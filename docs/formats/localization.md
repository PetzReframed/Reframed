# Browser interface localization

[Documentation](../README.md) | [Formats](README.md)

English is the only shipped language and the default. General Options now
includes a Language dropdown with English as its only choice. Labels come from
the English JSON catalog; supported locale codes remain explicitly allowlisted.
The browser stores the preference under `petz-port.language`, initializes
`document.documentElement.lang` from it, and uses a cached preference in both
MAIN and WORKER. Unsupported stored locales fall back to English. There is no
automatic language detection or deployment locale setting.

## Planned language selection and resource overrides

- [x] Add a Language dropdown to General Options, initially English only,
  with its labels in the English JSON catalog.
- [x] Persist the selected locale, initialize it consistently in MAIN and
  WORKER, and restore the opening selection on Cancel. Reset rooms/settings
  removes the preference after successful native Close.
- [ ] Extend stable message lookup to native menus, dialogs and other displayed
  resource text. Use resource IDs plus dialog/control or menu context to select
  an override; leave original executable, DLL and asset bytes untouched.
- [ ] Retain English fallback, interpolation/plurals and literal user content.
  Never replace command IDs, save keys, filenames or pet names through global
  search-and-replace. Verify layout, keyboard access and unchanged save bytes.

General Options now has display-only catalog labels for its title, OK/Cancel/Help
footer and 21 original static controls. Sixteen added controls remain visible
in the current browser layout; five retain their existing hidden state. Exact
main-module/procedure identity and authored control tuples preserve original
resource bytes and native text buffers. Six further Weather/Day-Night labels
are matched only during original initialization. The Photo dialog also has
display-only labels for its title and four native buttons. Adoption naming and
Rename have exact-match fixed labels, and the pledge has its two button captions;
Petz Profile has thirteen fixed display labels, Return confirmations have nine,
the Spay/Neuter dialogs have nine, the two Import dialogs have twelve, and MENU120 has twelve overrides, including the original Import From submenu, its four game choices and Select Skinz.
Dynamic native headings and painted pledge content remain outside these slices.

## Catalog and covered interface

The idle File menu reads its title, Picture Gallery, Back Up and Restore captions from the page catalog. During play, Local Files and Save Petz also use catalog text. Game Speed and its four radio choices use `menu.speed.*`. Both menus keep their command numbers and deployment policy keys when their captions change. The import and skin overrides apply only to the original menu rows, so a caption supplied later by the game retains its own text.

The browser-added Options menu entries use six `menu.options.*` catalog keys
for Sound, Debug, Cheat, Voice, Hosts and Mods, alongside `keybinds.menu`.
Their labels are resolved only for display; canonical command numbers,
availability keys, menu grouping and callbacks remain unchanged. English
fallback, literal markup-looking text and hidden/disabled controls pass 20
focused menu/catalog tests and an isolated real-browser DOM check. Only
English is shipped; this does not localize the remaining native menu resources.

The catalog stays editable JSON. The server materializes only the browser
response for `/shared/browser-i18n.js` into ordinary JavaScript using
`JSON.parse` of the escaped original catalog text. Unbundled source serving
and the optional accessor-optimized source copy use the catalog beside their
selected web root; the next request reflects edits. Versioned production web
bundles compile that JSON at build time, so catalog changes require rebuilding
the production image. They contain ordinary JavaScript, not JSON module imports.
Node source imports remain unchanged. An exact import guard fails closed if the
source contract changes. No top-level await, CSP relaxation or MIME-sniffing
exception is introduced. This avoids a locally reproduced Firefox 155 worker
JSON-module failure (`NS_ERROR_CORRUPTED_CONTENT` despite an HTTP 200 JSON
response), independently of Cloudflare. It is a browser-port compatibility
correction, not an original Petz defect.

[web/content/ui-en.json](../../web/content/ui-en.json)
contains stable message IDs for the page around the game: Run, File > Save Petz,
Reload game, Back Up/Restore, status and failure text, accessible labels, loading
progress, reset confirmations and import/save/backup results. Existing English
wording, punctuation, plural forms and list joining are preserved. The catalog
also covers the pet-limit preference, litter-size selector and Cheat Options
panel text. Eighty additional `cheats.*` messages supply the title, action and
field labels, need names, pregnancy steps, selection prompts, status formatting
and Close. Stable action/control IDs, need indices, step seconds, trait and
mini-game indices and request payloads remain unchanged. The page lookup is
used unless a standalone caller explicitly supplies a Cheat service lookup;
the title and body use the same service. Backend species, growth-stage,
personality-trait and mini-game names, pet names, service messages and errors
remain literal values. This does not translate all native or backend text.

Sound Options
chrome uses thirteen `soundOptions.*` messages for its title, volume group,
master and six channel labels, mute choices, percentage output and Cancel.
The page supplies the existing lookup service; standalone callers fall back to
English. The title-bar X (`dialog.closeWindow`) and Escape keep live previews and Cancel restores the opening values.
Channel IDs, numeric settings keys, original sound flags and backend diagnostic
text remain unchanged.

Debug Options uses twenty additional `debug.*` messages for its title, action
buttons, status and tick display, diagnostics accessibility and copy feedback,
reset choices and Close. The existing test-crash messages and the
`debug.touchControls` check box label remain in the same catalog. Diagnostic JSON and backend errors remain literal; translating a label
does not change pause/step gates or the `rooms` and `all` reset scopes.

Voice Commands uses twenty-eight `voice.*` messages for panel labels,
accessible names, engine display labels and owned status/transcript formatting.
The page passes its current i18n service; standalone callers retain English
fallback. Engine IDs, recognition actions, numeric levels and timing remain
unchanged. In-game feedback uses twenty-nine `voiceFeedback.*` messages for
recognized concept captions, pet-name labels and heard/no-command formatting.
Recognition vocabulary and aliases, backend errors and practice messages
remain literal. The shared caption-close accessibility label uses
`dialog.closeWindow` in Sound, Debug, Cheat, Hosts, Voice and About Host panels.
The dialog helper retains its English default; Cheat captions use the same
service-catalog precedence as their title and contents.

Edit this JSON to change the English browser-shell copy. Keep each ID, named
placeholder and plural shape intact. The server exposes exactly
`/content/ui-en.json` and `/shared/browser-i18n.js`; it does not expose arbitrary JSON
content paths. In the canonical source, the catalog is a JSON module imported by the lookup module.
Reloading the page reloads the application with the stored browser language
preference. Choosing a language does not rewrite native game saves or assets.

This catalog is not an override for user-authored content. Existing
`web/content/help/` (the Help window's own pages and their `contents.json`), `about.md`, `help-menu.json`, `intro-page-<n>.md` and
dated `changelog/YYYY-MM-DD.json` entries remain independent, authoritative editable
files, with their existing loaders and behavior. Resource filenames, pet names and diagnostic details passed into
messages remain literal values.

## Lookup API

[web/shared/browser-i18n.js](../../web/shared/browser-i18n.js)
exports `BROWSER_LOCALES` (currently only `en`) and
`createBrowserI18n({locale = 'en', messages = {}})`. The returned object exposes
`locale`, `t(id, values)` and `list(items)`.

```js
const i18n = createBrowserI18n();
i18n.t('action.run'); // Run
i18n.t('save.complete', {count: 1}); // Saved 1 pet in this browser.
i18n.t('progress.buildScene', {scene: 'Family Room'});
```

Plural entries have `one` and `other` forms; `count` is a nonnegative integer.
Named placeholders such as `{scene}` are substituted once, without recursively
interpreting their values. Unknown IDs or missing required parameters fail
explicitly. An injected partial `messages` object falls back to the English
catalog for absent IDs; injected entries must preserve the original placeholder
contract and plural shape. Values are rendered through text nodes/textContent,
not interpreted as HTML.

`mountNativeApplicationPage` accepts an explicit `locale = 'en'` or injected
`i18n` object for integration and tests. `app.js` reads the cached browser
language preference before constructing the lookup service and sets the document
language accordingly. It does not read an
unimplemented `uiConfiguration.locale` setting. Native command IDs, toolbar
policy keys and storage identifiers remain independent of displayed text.

The Toy Case magnifier and its text field share the `caseSearch.find` label. Its clear button uses `caseSearch.clear`. These browser controls get their labels from the running game’s UI catalog. Original and imported toy names remain searchable as authored. The magnifier also exposes its expanded state to assistive technology when the player opens the field, closes it, or puts away the Case.

## Original translation resources and remaining scope

`native-shell-translation.js` preserves the original retained
`translationkit.txt` / `translationkitunicode.txt` behavior. Its Shell arrays
are used by scene/name resolution in native Area, Oberon and pet code. They
are not repurposed as a browser message catalog.

The browser open-file picker and Help viewer chrome use the English catalog,
including validation, fallback errors, named values and Find result plurals.
The page injects its existing i18n service; standalone callers retain English
defaults. Native picker titles and filter labels/patterns, filenames, selected
file bytes and authored Help titles/body text are preserved.

The browser picture picker now uses nine English `picturePicker.*` keys for
its title, file label, instructions, reading status, actions and three owned
validation errors. The page passes its existing i18n service; the picker and
two-argument normalizer retain English defaults. Filenames and arbitrary decoder
errors remain literal, and BMP normalization and saved bytes are unchanged.

Native resource text beyond the scoped General, Photo, adoption/Rename, Profile,
Return, Spay/Neuter, Import and MENU120 labels, and remaining settings/backend
text, remain outside this coverage. There are no shipped
non-English translations. Expanding coverage must retain native command/policy
identities, filenames, saved bytes, gameplay behavior and editable user content.
A complete localized native interface and additional translated catalogs
remain future work.

## General resource labels

The four title/footer messages and 21 added static messages use the original
General dialog 128 identity. Static lookup also matches control ID, class,
style and authored text, distinguishing repeated ID 65535 group captions.
The actual layout keeps Sound/Hosts controls hidden; it does not make them
available again. Six further mappings cover the original INIT-rewritten
Weather Effects and Day-Night Effects groups and four Day-Night radios. They
require the exact authored control tuple and native text from string resources
`20ab`–`20b0`, and apply only during synchronous native initialization. Native
buffers remain original; later WM_SETTEXT wins even when it repeats the original
English text. Dynamic wallpaper filenames remain literal.

Presentation replacement preserves resource bytes, native text readback,
checkbox state and command IDs. Authored caption overrides and later native
WM_SETTEXT win, including after later checked/enabled updates. Existing
ampersand rendering is retained; translated Alt mnemonic routing is not added.
Footer labels still reject unsupported lone ampersands.

Actual MAIN and WORKER checks cover translated checkbox/group/Reset labels,
original native text, Tab/Shift-Tab, Enter/Escape, focused Space, Cancel/OK,
Reset warning flags and Help. A separate explicit native WM_SETTEXT injection
checks adapter precedence; it is not public gameplay input. Both runs close
with zero owners and unchanged source pins. See
[Native General resource labels](../testing/localization.md#native-general-resource-labels).
Only English and short test overrides are covered, not a non-English catalog,
long-label/mobile geometry, resource labels outside this General slice or new
mnemonic routing. The six initialized captions also pass real MAIN/WORKER
Space selection, Cancel, OK commit and restoration of the original Day-Night
mode, with original native text readback and zero-owner Close; see the same
[acceptance section](../testing/localization.md#native-general-resource-labels).

## Photo resource labels

The original Photo dialog 135 title and four buttons use five
`native.main.dialog.135.*` catalog keys. The controls are Take Another Photo
(1052), Take Other Petz Photo (1053), Take Both Petz Photo (1054) and Postcards
(1267). The English catalog shows 1053 as "Take &Next Petz
Photo" (the resource and the native text buffer keep "Take
&Other Petz Photo"). The caption the game sets on 1054 while more than two
pets are out ("Take A&ll Petz Photo", WM_SETTEXT from `native-photo-dialog.js`)
is the game's own English text, not a catalog entry, like any later
WM_SETTEXT on this dialog. Lookup requires the main module, dialog resource type and number,
canonical Photo procedure, and exact authored control class/style/text. The
original assets and native text buffers stay unchanged; unrelated dialogs or
customized resource text are not replaced.

Native Save, Cancel and Auto Save controls retain their hidden state. The
relabelled native Background control and browser-added Toyz, Transparent and
Gallery controls retain their existing catalog entries. Later WM_SETTEXT and authored captions take precedence
over the catalog. Command IDs and existing ampersand display behavior are
preserved; translated Alt mnemonic dispatch is not added. Only English ships.
Catalog and resource-label tests and an isolated real Edge dialog
check cover it. The
browser check uses the reconstructed original dialog resource and verifies
pointer/keyboard actions, native text readback and cleanup, without a game world
or native Photo initialization. See [Photo validation](../petz/testing/petz-photo.md#photo-resource-label-validation).

## Validation boundary

The labels of the port's additions to General Options are catalog keys as well; what is verified about them is in
[General extension label localization](../testing/localization.md#general-extension-label-localization). Only
English ships; text outside the scoped native General resource-label slice remains separate.

What the component tests of each extension verify (the checks themselves, with their commands, are in
[localization checks](../testing/localization.md)). All of it is component coverage with English shipped: none of
it is acceptance on a non-English device, a physical phone or a live microphone, and resource text beyond the
General resource-label slice, backend Cheat descriptions and literal voice service text are separate work.

- **Sound Options.** Partial catalog fallback, translated accessible labels, all seven unchanged numeric volume
  keys, percentage interpolation on the initial, input and wheel paths, live mute, Cancel rollback, Close commit,
  background-mute rollback and literal backend errors.
- **Debug Options.** Translated actions with unchanged service gates, partial English fallback, explicit reset
  selection and exact scope values, paused Close, tick interpolation, exact copied diagnostic text, clipboard
  fallback and literal backend errors.
- **Cheat Options.** Exact need, trait, game and step payloads, growth and pair and litter eligibility, hidden and
  disabled controls, service and page locale precedence, English fallback, status interpolation, literal names and
  backend messages, and Close focus.
- **Voice Commands.** Engine IDs and actions, readiness gates, subscription and Close focus, percentage and time
  formatting, partial English fallback and literal transcript, pet names, practice messages and backend errors,
  with the Moonshine and Vosk fixture engines.
- **Voice feedback.** All 25 concept captions, literal transcript and name interpolation, deduplication, no-command
  text, unknown concepts and partial English fallback; recognition inputs and overlay lifetime are unchanged.
- **Caption close buttons.** All six affected panels, literal accessible text, Cheat service-catalog precedence,
  Sound rollback, focus restoration and Voice unsubscribe. This is accessibility text; geometry and native resource
  labels are unchanged.
- **Picker and Help chrome.** Translated chrome, unchanged file transport and Cancel/Escape, Index and Find, and
  literal error values. An isolated check in real Edge DOM, without the native engine or a worker, covers
  shared-keyword Index selection and Cancel, Find with zero, one and two results, exact selected-topic Print
  dispatch, literal authored and native titles, fallback Help errors, picker extension filtering, exact file bytes
  and name, and Escape. Print is intercepted to verify the topic identity, and file selection uses browser
  automation rather than an OS picker.
- **Picture picker** (`tests/petz/browser-picture-picker-i18n.test.mjs`). Full normalized-byte equality under
  English and injected messages, literal filenames and decoder errors, cancellation and focus, stale completion
  after Cancel and reopen, and a newer selection winning a late older decode; an invalid selection also clears
  prior usable bytes. A real Edge conversion and storage check verifies that a 3-pixel-wide BMP input becomes
  4-pixel-wide output with correct bottom-up BGR orientation and a repeated final column, with owned bytes,
  deduplication, exact reopened bytes and path, quota rollback, checksum rejection and picker Cancel, Escape and
  invalid-then-valid selection. Separate
  [mobile picker checks](../petz/testing/mobile-layout.md#mobile-native-file-and-picture-pickers)
  establish phone-sized DOM geometry, literal filenames and aligned BMP bytes; neither check claims a native game
  session, physical device or OS picker.
- **Pet limit and litter controls.** The panel, preference, shell and catalog, reset, availability and options
  tests, including denied storage access at mount and failed writes without false saved-state reporting. In the
  browser, the public pet-limit and litter selections, the save and reload boundaries and four strict zero-owner
  native Closes per runtime pass on both runtimes.
- **The shell.** Catalog and shell behaviour with availability, Help and Intro: injection checks preserve control
  keys, command identities, restrictions, user settings and Help configuration, including markup-looking strings
  rendered literally. Two Python checks verify the exact catalog and module HTTP routes and the JavaScript and JSON
  MIME and parsing requirements of the start-up import graph. A bounded Edge check renders markup-looking labels of
  an injected catalog as literal text while hidden and disabled control keys stay unchanged; the English
  application then completes 11 updates on the main runtime and 12 on the worker with WASM ready, public Pause,
  Resume and Pause, and native Close with all tracked native owners at zero. This verifies JSON module loading and
  the bounded shell flow in the tested Edge environment, not support for every browser version or complete
  native-interface localization.

The shell work introduced no language chooser and no locale environment setting; the General
Options preference is described below.

## General Options preference acceptance

The English-only select passed actual MAIN and WORKER public General Options,
persistence and fresh-runtime readback checks. Each run completed two
zero-owner native Closes with unchanged source pins. See the
[Language preference checks](../testing/localization.md#general-options-language-preference)
for commands, screenshots and exact limits. The browser checks exercise
selection, Cancel and OK with English only. They do not establish browser
acceptance for the separate native-menu or adoption/Rename label slices.
Additional translations remain unimplemented. Reset behavior and cached
worker/page transport have separate focused regressions.

## Native application menu and adoption naming labels

MENU 120 resolves eight original labels through the English catalog. These include the File, Options and Help headings, Import From, Select Skinz and Exit under File, and General Options and Cleanup under Options. Each
lookup requires the canonical module, live original menu root, resource ID,
authored path, command identity, popup kind and original text. Private row
provenance survives check/enable state changes and positional insertions, but
native text, command-ID or submenu replacement retires it, even if the new text
matches the original. Native menu snapshots and string readback remain unchanged.
Authored Help contents, dynamic scene/pet menus and Editor menus retain their
existing owners. Menu rendering receives the stored browser locale in both
runtime construction paths. English is the shipped locale.

Labels in `web/content/help-menu.json` are literal display text. For example, `Care & Feeding...` appears exactly as written. The default `Licence...` caption uses `menu.help.licence`. Editing that caption in the Help menu file takes precedence. Options panel actions and the Editor’s Delete action also preserve literal ampersands from the catalog. Original Windows menu captions continue to interpret keyboard mnemonics.

Adoption naming dialog 163 has four display-only messages: OK, Cancel, Petz Name
and Your Name. The two repeated static control IDs are distinguished by their
original class, style and text. The adapter accepts left-, centre- and
right-aligned text controls for lookup, while exact resolver tuples prevent
unrelated overrides. Pet/owner edits, formatted native headings and subsequent
native text assignments remain literal. Original resource bytes are unchanged.

Rename dialog 160 adds its OK/Cancel captions, two name-field labels and fixed
instructions; pledge dialog 164 adds Adopt and Don't Adopt. Neither dialog gains
a resource-caption override, and all formatted headings, hidden controls and
painted pledge content stay native. Subsequent native text assignments win.

The dialog and catalog tests (see the
[Import checkpoint](#import-confirmation-resource-labels)) include three
Rename and pledge regressions. The menu and catalog
tests cover checkmark, data and type mutation and attachment
failure. Visible header labels are resolved before ownership, listeners or DOM
changes, so a catalog error leaves no partial menu.
Tests preserve input/command identities, literal markup-looking strings, English
fallback, native readback, menu policy, Help ownership and disposal. The menu
fixture uses an authored synthetic resource graph and mocks only construction-time
hash verification; it does not establish original-byte integrity. No additional
native-game browser, non-English layout or physical-device acceptance is claimed.

Python checks cover the complete startup import-route graph,
materialized catalog execution and invalid-catalog rejection. They serve/read
source modules and synthetic fixtures without starting the game. This confirms
the added dependencies have source routes, not a production-image build.

## Petz Profile resource labels

Petz Profile dialog 183 has thirteen display-only English keys: its title, ten
visible button captions and the Petz Info/Your Comments labels. Lookup requires
the canonical main-module procedure and exact original control ID, class, style
and text. The picture, formatted pet-name heading, editable comments, read-only
information and hidden Do Not Press control stay native. Original resource bytes
and native text readback remain unchanged. Native INIT and later text writes win,
even when they repeat an original caption.

Three regressions use the original 804-byte template reconstructed in the fixture
and pinned by its inventory SHA-256. All three fail before the mapping; the final
focused dialog/catalog group passes 32 tests. Fake DOM assertions cover display
text, ownership cleanup and command identities, not browser layout or execution
of the native Profile procedure. Enter in the multiline comment field remains
consumed by the edit. Button Enter remains browser default activation; the fake
DOM uses an explicit click for that step, without changing keyboard code.

The initial green attempt exposed an incorrect fake-DOM
keyboard expectation; its failure log is retained. The final group took 7.34
seconds, 184 MiB peak job memory, under the local resource caps, with no live
child or cleanup failure. Only English ships; translated-label geometry and real
MAIN/WORKER Profile acceptance remain separate checks.

## Return confirmation resource labels

Dialogs 161 and 162 expose nine fixed English labels through exact canonical
module/procedure/resource/control matching. Their titles, YES/NO buttons and
three fixed warning lines use the catalog. Pet-specific control 1107 remains
native. NO keeps its original default-button style, and later native text updates
take precedence, including identical authored text. Neither the confirmation
procedures nor their return commands change.

Three regressions reconstruct the full 316- and 442-byte DIALOGEX templates and
verify their inventory hashes. They cover native bytes/readback, formatted pet
text, exact tuple exclusions, default NO, Tab/Enter/Escape and click command IDs
in the small DOM fixture. They do not execute a pet return or establish real
browser layout. All three fail before the mapping; the complete focused
label/catalog group passes 35 tests in 7.64 seconds, 185 MiB peak job memory,
with no live child or cleanup failure. 

## Spay/Neuter confirmation resource labels

Dialogs 184 and 185 use nine English catalog entries. The first dialog uses its title and Yes/No entries. The second uses a title, a warning and separate button captions for male and female pets. For females, the native initialization procedure supplies Spay and Don't Spay. The display maps those exact captions after initialization. Later native text assignments take precedence. Pet names, pictures and the original resource strings stay available to the native procedure.

The template tests check the original 434- and 416-byte resources against their recorded SHA-256 digests. They verify translated display text, native text readback and both gender choices. In the final confirmation Enter and Escape choose refusal (command 2), and clicking the affirmative button sends command 1. These tests exercise the dialog without altering a pet.

## Import confirmation resource labels

The Case import dialog (167) and the file import dialog (171) use English catalog entries for their titles, OK buttons and the Male, Female and Don't Know choices. Dialog 171 also has Cancel and Help. The lookup requires the original main module, import procedure, dialog ID, control ID, class, style and caption. An explicit native caption write takes precedence.

Tests reconstruct the two original dialog templates and check their SHA-256 digests. Injected catalog text appears in the displayed labels. Reading the controls through the native API still returns their original text, including the format strings the importer fills with a pet's name. Selecting Don't Know still sends command 1208. The tests cover dialog rendering and command routing. End-to-end imports with translated copy remain unverified.

File → Import From also uses catalog text for the two browser-added choices, Petz 4 and Petz 5. Each native choice keeps its original resource path and command identity. A caption the game rewrites takes precedence. Hidden and disabled choices retain their deployment keys. The game still supplies dynamic pet data, formatted import messages and painted dialog content.

## Report attachment errors

Crash reports and player-written bug reports use the page catalog for screenshot and saved-data attachment errors. A rejected PNG or finished ZIP can report its measured byte length and configured limit. Selection of multiple attachments also checks their base64 length and JSON field overhead before reading the files into memory. The sender separately checks the complete UTF-8 request with the report text. An export or storage failure retains its original diagnostic message. Physical device memory use during report preparation remains unmeasured.

## Accessible field and window names

The adoption and Rename dialogs associate each name entry with its visible caption through `aria-labelledby`. The dialog presenter recognizes an immediately preceding, visible, anonymous right-aligned label on the same row, to the left of the edit. Each rendered label gets its own DOM ID, including when two dialogs are open. Changing the displayed caption also updates the field’s accessible name. Windows with a native system-menu close button use the existing `dialog.closeWindow` catalog entry for that button. Component tests cover the DOM associations and translated captions. Screen-reader speech on a physical device remains unverified.
