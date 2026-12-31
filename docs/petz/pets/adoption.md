# Adoption

[Documentation](../../README.md) | [Pets](README.md)

The Adoption Center and the adoption workflow: the Toy Case and split Rehome row in the shelter, preview pets, slot messages, clothed breeds, the breed list, name suggestions, destination room selection, the starter toy and the Happy Pet Certificate.

## Toy Case and Rehome row in the Adoption Center

The Toy Case follows the player into the Adoption Center (`GetMoveCase` `+3c` in
[`native-adoption-area-lifecycle.js`](../../../web/petz/native-adoption-area-lifecycle.js))
so players can pull out toys for preview and visiting pets and travel to other
rooms through the Case's **Go To** button. Home-room pets stay in their own room
(`GetMovePetz` `+40` remains `0`) and are restored when the player travels back
without adopting a new pet.

Adoption Center preview pets, walk-in strays and Rehome visiting pets cannot enter
or be placed inside the Toy Case. Door queries in the Adoption Center exclude the
Case's pet Door ([`native-world-admission-prelude.js`](../../../web/petz/native-world-admission-prelude.js)),
held and dropped Door checks and State 13 reject the Case's Door for shelter and
Rehome pets, the Case's pet Door and pet-slot **Pick A Pet** buttons ignore
clicks in the Adoption Center, and the Case's toy drop target and host admission
reject pet and preview actors. Dropping a shelter or visiting pet on the
Adoption Center's own building Door sends it back inside as usual.

With **Go To** on the Toy Case, the Adoption Center panel's bottom-right button
row (`ButtD`, `+3c90`) becomes the split Rehome menu (**Adopt** on the left and
**Rehome** on the right), documented in
[Rehoming and sharing between players](../interface/rehoming-and-sharing.md#rehoming-a-pet).

## Adoption breed list

**Pick a Pet** starts with **Random**, which chooses from all available breeds
for the selected preview slot. Open **Dogz**, **Catz**, **Pigz** or **Bunnyz**
to see that species' breeds. The first choice in each group is **Random**
for that species alone. For example, **Catz > Random** always picks a cat.

Only groups with an available breed appear. All choices respect the installation,
the Pigz and Bunnyz settings and the breed switches in File Manager. If there
are no eligible breeds, the main Random row is disabled. Opening or dismissing
a menu consumes no random choice.

Named breeds retain their original command IDs and 19-pixel rows. Hovering
a breed shows its picture below its name, as in the original; Random has no
breed thumbnail. Longer lists scroll with the mouse wheel. Random is a port
addition; see [its checks](../testing/adoption-and-pet-files.md#random-adoption-choice).

When enabled files share a breed name and species, their row opens a side
menu. Hover, tap, or press Right to see the choices. Left or Escape returns
to the list. Each file keeps its original command. The Case still lists
individual pets separately.

**Alley Cat** offers **Original** and **Mostly Flealess**. The latter changes
the Messiness gene (behavior index 11) from level 5 (100) to level 3 (80–100).
The normal gene setter rolls once and applies the same base to both halves.
A roll of 100 is still possible. The variant shares the original breed's
appearance and sounds. The choice applies only while creating this preview.
The resulting genes travel with the saved pet. Random and walk-in strays
keep the normal file selection and do not roll for this extra option.

The [variant definitions](../../../web/petz/native-adoption-variants.js)
describe differences from a base breed. The Mostly Flealess module's
603-byte genome routine at RVA 0x11b0 differs in one byte at RVA 0x1281.
Its SHA-256 is `ff15cd00796057e11c87cdb9568b22b0d16f683d934b3459b30bdf6083e5293c`.
The [genome builder](../../../web/petz/native-breed-genome.js) applies the
level change without replacing the installed breed. The browser adoption
flow check accepts `--mostly-flealess` to exercise this choice.

## Adoption name suggestions

The dice button beside **Petz Name** suggests a name for the selected breed.
It changes the editable name field without adopting the pet or closing the
dialog. A player can roll again or type a name; the original name validation
and adoption confirmation still apply. Suggestions use browser randomness,
separate from the game's simulation random sequence.

Each of the 32 supported breeds, including Pig and Bunny, has an editable JSON
file in `web/content/pet-names/en/`. Each file contains its exact `breed` label
and a `names` array. The supplied lists contain 100 names each, chosen for the
breed's origin, look or temperament. A name can appear in the lists of several
breeds, but only once in a list. Names must be unique within the list, contain
printable ASCII, fit the original 255-character buffer, and omit filename
punctuation and ampersands. The supplied names are single words of 2 to 12
plain letters, well inside the 234 characters that the game's 260-byte path
leaves for the name in `C:\Petz\Adopted Petz\<name>.pet`. At least two names
are required, so a roll can avoid repeating the current name. Reload the game after
editing a list; successful lists are cached for that game session. A missing or
invalid list leaves the current name untouched and the dice button reports that
suggestions are unavailable. Native validation still rejects an adopted pet's
existing name.

A breed with no list of its own, such as a player's breed added through Local
Files, borrows a list by its animal: the Alley Cat's for a cat and the Mutt's
for a dog, the two breeds of no pedigree, and the Pig's and the Bunny's own
lists. The dice finds the animal in the breed's row of the game's breed catalog,
by the breed name the dialog shows. A breed whose animal is not found gets no
suggestion.

A roll skips the name in the field and every name one of the player's pets
already has, so it never offers a name that the dialog's OK check (`40e940`)
would refuse. The dice reads those names where that check reads them: the
game's roster of pets (`66aa00`, the name at LoadInfo +2), which holds a row for
every `.pet` file in Adopted Petz and for each pet adopted since. It compares
them the same way. The trailing spaces of the suggestion are cut, a pet's name
is taken as it is, and only A to Z are folded to lower case. When every name of
the list belongs to a pet, a roll skips only the name in the field.

Tools > Breed names its kids from a list of its own beside the breeds' folder,
`web/content/pet-names/kids-en.json`, by the same comparison with the roster's
names ([Names](../interface/tools-menu.md#how-a-kid-is-made)).

## The Happy Pet Certificate

PetSprite::RunUpdate's branch `4d2eaa`..`4d2f12` runs for a pet that has not
earned the certificate (PetzInfo +5bc80 is 0), outside the Adoption Center,
when brain +134 is at most 10, brain +160 is at least 50 and the owner text
(+5bbb8) is not the static empty text `0x5b6428`. An adopted pet always has
one: Adopt Now's naming dialog offers Shell +240 as the owner (string 0x1c02,
"unknown", which start-up `4795c0` loads before any remembered "Last User Name
Entered"), and its OK (`40ea70`) refuses an empty owner with message 0x1c.
Registration (`40c6e0`, `native-application-registration.js`) does not fill
+240 at start-up: it first writes the two serial numbers the program holds,
both valid, so its dialogs 130 and 131, whose OK stores the typed user name as
"Last User Name Entered" and gives it as owner to every pet whose owner text is
empty or string 0x1c02, never open. A pet file whose owner text is empty, which
the loader reads back as the static text, never earns it. The branch sets +5bc80, asks the pet's own v+8fc (GetMyAdoptedPetIndex
`57e3b0`, argument 1) for its adopted index, and either queues CommandList
request 12 (while DoWM_TIMER runs, `6587d0`) or posts 0x865/0x84a50000 to the
Shell window. Both reach `40a750` (`native-happy-pet-certificate.js`), which
returns at once while a Shell modal is open (+550), builds the AdoptFonts at
`659534`, plays cursor event 0x12, and opens dialog 235 with procedure
`40a480`. The dialog writes string 0x20b1 ("%s has achieved a perfect state of
happiness.") with the pet's name into `65898c`, drawn in the hidden static
0x52c with DrawTextA 0x11, and draws bitmap 237 in frame 0x529. OK, Cancel and
the close button delete the bitmap and end through `401ef0`.
`native-pet-update.js` uses the lifecycle services' `57e3b0` (`getBreedIndex`)
when the world provides no `getMyAdoptedPetIndex`. Because +5bc80 is set
before the post, a certificate earned while a Shell modal is open is never
shown (original behaviour, kept). The browser dialog platform makes SS_*RECT
and SS_*FRAME statics without SS_NOTIFY transparent to the pointer, as Windows
returns HTTRANSPARENT for them, so frame 0x529 does not cover OK.

**Don't show the Happy Pet Certificate (port addition, on by default).** General Options' Gameplay group has the box
([Options windows](../interface/options-windows.md#options-general-options)). The branch above runs as it is, with the
same reads and writes in the same order: +5bc80 is set, the adopted index is asked for and the notice is queued or
posted, so the Petz Profile shows the certificate and the pet's next save keeps it. Ticked, `40a750` returns at once,
as it does while a Shell modal is open, so nothing of the certificate comes: no AdoptFonts, no raised Shell +550, no
clearing of the WinMenu bytes `6587ec`/`6587ed`, no DlgGlobals +34 countdown (which takes the world's first timer
tick while the dialog is open) and no dialog 235. The certificate's music goes with it. Cursor event 0x12 is the
Cursor's event sound (AlpoSprite `4a8ce0` on `66a338`), whose row for event 18 has no random divisor: with the
Cursor's mixer (+28) set it first stops every sound of the game's mixer (`431690`, each cache slot's buffer), then
plays sound 64 of `Sounds_Global.txt` once, `Art\Sprites\Sounds\birthmusic.wav` (Petz 5 Rez.dll's WAV `BIRTHMUSIC`).
With the box ticked neither happens, so the room's sounds go on. The box is read live when the notice is answered
(`world.nativeGameplay`), so unticking it gives the next certificate its window and music again. The Certificate of
Birth (`4129f0`) plays the same music and is not affected. Evidence: `tests/petz/native-happy-pet-certificate.test.mjs`
runs `40a750` and the 0x865 arm ticked and unticked. In `tests/petz/native-happy-pet-certificate-original.test.mjs` a
Calico female cat built through the port's adoption without the certificate earns it in the Family Room. Unticked,
dialog 235 opens for her index after birthmusic.wav is asked for. Ticked, no dialog opens, no sound name is looked up
and no sound buffer is touched. Both runs post the same notice and have the same live actors when it arrives. No run
of them is recorded yet, and no browser check covers the box.

## Adoption Center preview insertion

`native-adoption-pet-insertion.js` implements `4ddfe0..4de2a2` and is composed
before Application initialization. It clones the selected installed-breed
LoadInfo, allocates a live pet ID, creates a fresh GUID through the existing
native GUID routine, resumes catalog watchers, loads the breed and retains the
actual pet in the selected Adoption Center slot. Initialization and optional
entrance action preserve the original preview flag and live slot reads. Existing
saved-pet identities are not rewritten.

With the bunny's switch on, the new pet's initialization (`+468`) runs in the
bunny looks service's adoption scope, where a new bunny's drawn look seed
becomes one of the center's coats or classic looks
([Bunny coats](pigs-and-bunnies.md#bunny-coats-port-addition)). The Back
Yard's visiting pig and bunny are made in the same scope, so they look like
the pigs and bunnies the center offers
([Scene host characters](../world/hosts.md#scene-host-characters-1)).

Seven runtime regressions cover descriptor preservation, byte-valued flags,
watcher callback ordering, live selected-slot changes and failure diagnostics.
Three original-source checks pin the complete body and verify all 32 breed
initialization wrappers, including the callee's byte consumption. The reached
automatic-admission route uses the new browser UUID service. Filename failure
dialog `401430` remains an explicit service when both notification gates are set.

## Adoption workflow

The production page completes an adoption end to end: Pick A Pet, breed menu,
the pet's arrival through the Door, Adopt Now, the original naming and pledge
dialogs, the durable `.pet` save and the move to the chosen destination room
(Family Room by default). The Sprite_Adpt buttons are, in order, the two slot
buttons ("Pick A Pet", or the slot pet's icon and name), "Adopt Now" and the
split Rehome row ("Adopt" and "Rehome").

- **Pick A Pet (`4dddc0..4ddfda`, `native-adoption-pet-menu.js`).** Records the
  slot in `+3d04`, replaces Shell `+75c` with a new popup menu and pauses both
  breed-folder watchers (`6597f0`/`6597f4`: byte `+14`, ResetEvent). One
  MENUITEMINFOA row per installed breed (`wID` 3000+row, thumbnail `+3d18[row]`,
  icon `4d70a0`) is inserted for `count − (both species ? 2 : 1)` rows, so Pig and
  Bunny are left out. Command 9 is queued at the slot button's top-right corner
  through `ClientToScreen`, with Shell `+50c` set for the custom popup. The
  browser popup presents the rows as DOM buttons.
- **Breed choice.** The popup's WM_COMMAND reaches `4ce4b0`, which calls
  `4ddfe0` only while the current Area is "Adoption Center". The existing
  insertion loads the breed, resumes the watchers and initializes the pet, which
  then walks in through the Door (State inactive `addToDoor`).
- **Adopt Now (`4de7a0..4deb4c`, `native-adoption-adopt-now.js`).** Button 2
  queues application command 4. For each occupied slot whose pet is not leaving
  (`+3e0c`), it copies the pet's LoadInfo and runs the naming coordinator. A pet
  that is named gets its name, a new picture (`+474(0xf3)`), PetzInfo `+5bbb2`
  cleared, a QueryPerformanceCounter seed in `+9bc`, the adoption time in
  ancestry `+18`, the adopter text, Age trait 12 (`4db210`), `+5bbb1` from
  LoadInfo flag 8 and pet flag `0x200` cleared. Its LoadInfo and PetzInfo
  reference are appended to the adopted registry and `4d9d20` saves it while the
  Adopted Petz watcher (`6597e4`) is paused; the watcher resumes with `+15` set.
  After any adoption, a slot pet that was declined leaves through Pet `+6c(1)`,
  both slot references are cleared, the game goes to the destination room
  chosen on the Adoption Pledge certificate ("Family Room" by default, queued
  through `4ceb10`) and the adopted-pet count option is rewritten (`47a460`).
  When **Adoption Center** is chosen, newly adopted slot pets also leave
  through Pet `+6c(1)` (into the Carrying Case and saved roster), `Sprite_Adpt`
  is dirtied so both slots redraw empty, and the game stays in the Adoption
  Center without queuing a scene change.
- **Naming coordinator (`40fef0..4103fa`).** Refuses to run inside another modal
  (Shell `+550`), builds the pledge font set (`40e6f0`) and, with more than two
  adopted pets, shows the Petz Care Alert (dialog 177, `40f1f0`) first. It then
  fills the pet name `658e10`, breed `659104` and owner `659424` (saved TextInfo,
  else Shell `+240`) and opens the naming dialog 163 with parameter 1 (male) or 3
  (female). On OK it stores the name in the LoadInfo, ancestry name and adopter
  and Shell `+240`, captures the scene pet's picture, plays cursor sound 16 once
  per Adopt Now and opens the pledge dialog 164 with the picture bitmap. Every
  dialog first increments the timer countdown (`478410+34`).
- **Naming dialog (`40ea70`).** Plays cursor sound 20, subclasses both edits with
  `40ea10`, formats "Name Your %s %s" from string `0x1be4`/`0x1be5` and the breed,
  and broadcasts pet event `0x33`. `40ea10` rejects `\/:*?<>|"`, `&` and NUL typed
  as WM_CHAR with MessageBeep. OK trims the pet name's trailing spaces and checks
  it against every adopted name, case-insensitively (`40e940`: messages `0x1c`
  empty and `0x1d` duplicate). The owner name is trimmed and stripped of the
  filename characters (`441840`); an empty owner shows message `0x1c`. Each
  rejection restores the text, focuses the edit and selects it (EM_SETSEL).
  The browser also uses this rejection path when a new name exceeds 234
  Windows-1252 bytes, with a prompt to shorten the name before adoption.
- **Pledge dialog (`40f4c0`).** Plays cursor sound 21, formats the five pledge
  lines with a space prefix that centres them in control 1118, "%s the %s" and
  "Adopted this %d%s day of %s, %d." from GetLocalTime with the original month
  and ordinal tables, and loads background bitmap 511. Adopt returns 1 and
  "Don't Adopt" or Close return 0. Port addition: a **Go to:** drop-down
  ([`browser-adoption-destination.js`](../../../web/petz/browser-adoption-destination.js),
  [`native-adoption-destination.js`](../../../web/petz/native-adoption-destination.js),
  UI availability key `adoption.destination`) stands to the left of **Adopt**
  and lists **Family Room** first, **Adoption Center** second, then all other
  eligible home rooms, travel rooms, the **Playpen**, the restored closets in
  the Petz 4 room set, and enabled custom playscenes. Confirming **Adopt**
  remembers the selected room under `petz-port.adoption-room` (Family Room
  keeps no key). Choosing **Adoption Center** saves and puts newly adopted
  pets away into the Carrying Case while keeping the player in the Adoption
  Center. If a remembered room is later switched off or unavailable, the
  drop-down and Adopt Now fall back to **Family Room**.

DialogBoxParamA and the durable write are yielded task intents (`{kind:'dialog'}`
and `{kind:'write'}`). Command processing hands them to the shell timer, which
suspends the WM_TIMER dispatch through the browser task driver; the save
boundary keeps the game's input and timers stopped while only the dialog
receives input. The browser dialog platform supports the Edit subclassing
(`GetWindowLongA`/`SetWindowLongA`/`CallWindowProcA`, typed characters as
WM_CHAR), EM_SETSEL and dialogs hosted inside their owner window. Paste is not
routed through WM_CHAR, as in Windows. MessageBeep is silent in the browser.
Text committed by an IME or phone-keyboard composition is inserted by the
browser (`insertCompositionText` cannot be cancelled) and does not pass through
WM_CHAR, so the naming filter does not remove its characters; composed
`a/b&c` stays `a/b&c`. How the original's Edit handles IME input is not traced.
See [naming typing checks](../testing/mobile-layout.md#adoption-naming-typing-under-load).

**Text code page.** The game's text is ANSI bytes, and the port treats them as
Windows-1252, the code page of the English Windows the original was made for:
a pet's name in its file, its file name in the browser's storage, the bytes the
game hands to its fonts. `web/petz/native-ansi-text.js` is the boundary between
those bytes and the browser's characters. Text the game sets in a dialog or a
menu is shown as the Windows-1252 characters of its bytes. A character typed
into a subclassed Edit reaches the WM_CHAR procedure as the byte an ANSI window
receives on such a system, which is what `WideCharToMultiByte(1252, 0)` gives
(the 452 best-fit pairs were read from Windows): the character's own byte
(0xE9 for an e with acute accent, 0x80 for the euro sign), else Windows' best
fit (C for a C with caron, A for a full-width A), else `?`, which the naming
filter refuses like a typed `?`; each half of a surrogate pair is one `?`.
Text the game reads from an Edit, a list box or a combo box is converted the
same way, so pasted text, which is not filtered, arrives as best fits and `?`.
One difference from Windows: the C1 control characters U+0080-U+009F keep their
value, because the port's own strings hold bytes as characters. An earlier
port cut a character to its low byte (an S with caron became a grave
accent, a Hebrew letter an Icelandic one). Pet files are unchanged: a name was
and is stored as its bytes, and for U+00A0-U+00FF the low byte is the
Windows-1252 byte. The game draws such a name with its own fonts (the Case
label, the Adoption Center's door, the Family Tree, the heart of two mating
pets, a custom scene's name in the banner and the More Scenes list), whose
glyphs are those of an English Windows ([Fonts](../../formats/asset-layout.md#fonts)): the
raster MS Sans Serif draws every letter of 0xA0-0xFF and a bar for most of
0x80-0x9F (an S with caron in a name shows as a bar on the Case, as on an
English Windows). A run with a soft hyphen (0xAD, which can only be pasted)
is still refused by the font platform and stops the game. The pledge, the
certificate and the birth announcement are drawn with Canvas fonts
(`web/petz/browser-adoption-dialog-gdi.js`) from the same bytes; a first line with
a non-ASCII character keeps four rows above its rectangle, where Canvas puts
the accents of capital letters (GDI's cell holds them inside). The names
offered to voice recognition are the Windows-1252 text too. Limit: the local
files panel and the cheat panels hold a name as its bytes' characters,
because they build file paths from it, and show a name byte of 0x80-0x9F as a
control character; 0xA0-0xFF, the accented letters, are the same there.
See [accented names](../testing/mobile-layout.md#accented-and-non-ascii-names).

In the original, a modal loop (DialogBoxParamA and MessageBoxA, and the common
file dialogs that run on the same dialog manager) dispatches every message of
the thread itself, including WM_TIMER. This is Windows behaviour (Raymond Chen,
"The dialog manager, part 4: The dialog loop"); it is not traced in Petz 5.exe.
The Shell procedure's WM_TIMER case (`403a00..403a43`) compares the window with
Shell +544, requires `IsWindowVisible(Shell +540)` and wParam 1003, and calls
`404310`. A modal dialog disables its owner, but the owner is still visible.
`tests/petz/test_native_modal_timer_reentry.py` pins these bytes.

- `404310` first lets the DlgGlobals +34 countdown use up one tick. Almost
  every dialog opener increments +34 before DialogBoxParamA. Among them are
  `40a750` (Happy Pet Certificate 235), `4129f0` (Certificate of Birth 188),
  `40bef0` (About), `40c350` (About Area 190), `40a890` (General Options),
  `40a080` and `419980` (Help and the Intro pages), `415650` (Petz Profile),
  `418900` (photo) and the WarnErr message boxes `401a80`, `401b40` and
  `401df0`.
- On later ticks it calls `PetzApp::DoDrawFrame` (`402f30`). That function
  skips the update only while its own flag PetzApp +10 (`6587d0`) is set, which
  happens when the dialog was opened from inside the update. When the update
  runs, `PetModule::DoDrawFrame` (`4f3550`) increments Shell +368 and runs
  Oberon.
- After that it runs the application members and, when PetzApp +24 is above
  zero, HandleShlRequests (`402fb0`). HandleShlRequests copies the request list
  (`4063f0`) and clears its count (`406460`) before running a request, so a
  reentrant pass never runs the request that opened the dialog again.

So the world keeps updating behind every dialog that is opened outside the
update. That covers the requests HandleShlRequests runs (the Happy Pet
Certificate, the Certificate of Birth, the Petz Profile, the photo dialog, Area
notices and Adopt Now) and the menu commands (`4046b0`: General Options, About,
About Area, Help and Import From). A dialog opened from inside the update keeps
the picture still, but its reentrant ticks still run the members and
HandleShlRequests. New dialogs that check Shell +550 do not open during this;
the others open as nested modals.

The port does the same. A native task that the browser task
driver runs keeps its SetTimer: the save boundary's `keepTimer` neither stops
nor restarts the timer. While the task waits in a modal loop, the message
platform delivers the due WM_TIMER through the same window procedure. The
modal loops are:

- the intents `dialog`, `message-box`, `retry-dialog`, `open-file` and
  `open-picture`;
- every modal DialogBox of the dialog platform;
- the game's MessageBox hook `resolveNativeMessageBox`.

Only timer messages are delivered there. Input and other posted messages wait
until the task ends, because the owner window is disabled. A durable write and
an asynchronous command step of a dialog procedure deliver nothing: they are
single native calls in the original. A press that arrives during a durable
write is kept, as Windows leaves input in a busy thread's queue. The save
boundary makes the game's container inert for that time, so the browser gives
a button event over the game to an element outside the container; the client
input (`browser-application-client-input.js`, `pointed`) then looks up the
element under the pointer with that inertness lifted and posts the press to
the game window, which handles it when the write ends. The lookup runs when
the event is handled, which in the worker runtime can be after the write.
Movement during the write is dropped. The same module keeps
the other input of that time too. A click on a control inside the container
(a dialog's button or close box, a menu row) reaches an ancestor of the
container, never the control: the control under the pointer where the press
began and ended is clicked once, in a task after the boundary (at once when
only the press began inside it); a drag that began elsewhere clicks nothing.
The browser also takes the keyboard focus from the inert client: the game
window that had the focus when `suspend()` was called, or one pressed during
the write, keeps the keys (posted, delivered after the write), its held key
bindings are not released by that focus change, and `resume` gives it the
focus when the boundary did not. A pet autosave is such a write, every 60
seconds by default, and `canAutosave` refuses while a dialog command holds a
native stack frame or a button is down, so a due autosave starts right after
a picker's answer or a press, when the next press often follows. Not kept:
keys aimed at a dialog's own controls during the write, a press on a combo
box or a file input (a script's click opens neither), and a Space bar pressed
and released wholly inside one write (both messages are delivered before the
next WM_TIMER, as in Windows, so no photo is taken).
`tests/petz/browser-client-input-save-boundary.test.mjs` covers the kept
input with the real boundary, message platform and client input over a page
fake with that inertness. A task queued from a reentrant tick runs
nested inside the same boundary, and the outer DialogBox returns only after it
ends. A due WM_TIMER that a write delays is delivered once afterwards, on the
timer's own schedule. The startup Intro pages have no timer to deliver:
`402570` runs them (`419980` at `402a32`) before PetzApp::Init calls SetTimer at
`4022b1`, and the browser starts its timer only after `initialize()` succeeds.
Intro pages opened from the Help menu keep the world updating like any other
dialog. Exit's confirmation and the page's own saves (Save pets, Close game,
Cheat Options) still stop the timer (`saveBoundary.run` without `keepTimer` in
`browser-native-application.js`: `closeReady`, `savePetReady`/`savePetsReady`,
`cheatOptions.run`).
`tests/petz/browser-native-modal-timer.test.mjs` uses the real message platform,
save boundary, task driver, `404310`, `402fb0` and `40a750`. It checks that:

- the update runs every 50 ms behind dialog 235 after one countdown tick;
- request 12 does not run again;
- no tick is delivered during a durable write;
- a reentrant tick's MessageBox (request 15) nests, and 40a750 returns only
  after that MessageBox closes.

Three of its four checks fail against the earlier modules.

The browser re-runs with this change passed: the save-pets check
4 of 4 (both pet orders, both runtimes), the Case search shade check in both
runtimes, and the gates exactly.

The pledge's custom GDI layer is a browser presentation boundary
(`browser-adoption-dialog-gdi.js`): the `40e6f0` fonts (Arial, weight 600) are
not part of the converted GDI font packet, so the space-width centring and the
text are measured and drawn with Canvas. Bitmaps are copied unscaled through the
owned surface DCs instead of `41a0a0`'s scaling. The original dialog templates
163, 164 and 177 and bitmap 511 are transported in application UI bundle v3;
v4 adds dialog 176 and v5 dialog 128 and bitmap 244 (after a format change: `python -m tools.petz.assets extract`
from the installation derives the packet's recipe anew, then `python -m tools.petz.assets build`).

Reached dependencies recovered for this path:

- Adoption ENV slot `+a8` imports ord 7066 (`4afe80`), so new pets add the
  Adoption DownloadArea library to their LnZ libraries.
- Sprite_Adpt `+2a4` is the shared sound body `4a8c90`; its sound results are
  20-byte records. `+1ac` (`4ddbb0`) and Door `+1ac` (`4e7a10`) are reached when
  a pet joins the Door.
- Rain and snow particles answer `+28` (`420c10`) and `+1ac` (`4ad580`).
- Clothing section vectors use the LnZ storage record views; the 28-byte
  library allocation is passed to the shared library constructor.
- Sprite_Adpt `+2d8` (`4de310`) saves the Area's pets into the two SpriteReference
  rows on Area exit; a pet answering `+68` is saved as null.
- `41c510` takes its short path when the watcher's `+15` is set: clear it and
  retire both empty scratch vectors. A foreign change still needs the full
  rescan (`41c5c4..41d452`).
- The timer countdown diagnostic is `4098f0` (RET).
- Pet Area exit reads the pet event rows from the vector's own storage and
  destroys them through the pet event destructor.
- Deleting a pet while the Adoption sprite is in the current Area dirties it
  through Sprite_Adpt `+4c` (Alpo Dirty `4a7d00`).
- Footprints answer the Area-exit queries like the Door; Lair Host `+14`
  (`49cdd0`) places a Mouse at the Lair's `+34` point before `4c1c60`.
- The application payload carries the clothing modules named by breeds'
  clothing rows (seven `.clo` files: six sweaters and the pink bow), served by
  `native-clothing-module-platform.js`.
- Pets of the five clothed breeds put their clothes on in the shared heap; see
  [Clothed breeds in the Adoption Center](#clothed-breeds-in-the-adoption-center).

Remaining on this path:

- Go To now presents and travels; see [Scene travel (Go To)](../world/scene-travel.md#scene-travel-go-to-1).
- The full Adopted Petz rescan (`41c5c4..41d452`) for changes made outside the game.

Base Area destruction follows all five native exception-unwind states from
`4ad5d0` and delegates active Host cleanup to the existing `4c0620` body with the
actual displaced Area head. Thirteen Area tests and twelve Alpo tests include
active-host child deletion, body-owner failure, retained host-failure ownership,
and root-table-before-head resolution. Full destructor bytes and unwind map are
pinned alongside the world-controller evidence.

## Clothed breeds in the Adoption Center

Bulldog, Chihuahua, Poodle and Scottie carry a `[Flat Clothing]` sweater row and
Chinchilla Persian an `[Add Clothing]` pink bow. Each row sits under a per-pet
variation directive, so only some individuals wear it (see
[quirks](../original-game/quirks.md#only-some-pets-of-the-dressed-breeds-wear-clothes)). These
are not the scene hosts' outfits, which only the Area files' host LnZs name:
`470570` builds clothing from every loaded LnZ with no host gate, and `57d920`
replaces it with saved clothing only for adopted saves above version `0x4d3`
(`test_native_breed_clothing_scope.py`). A
dressed pet's geometry reload (`4544b0`) calls `PutOnAll` (`428b80`), and its
saved-color pass (`457870`) takes the clothes off (`428e40`) and puts them back.

Three shared-heap faults stopped these pets, and with them any Adoption Center
that a dressed stray walked into:

- **The Ballz binding.** `PutOnAll` stores the pet's XBallz in the row's `+c8`.
  In the shared heap that pointer resolves to the Ballz allocation itself,
  decorated in place with its record fields (`prepareNativeBallzStorage`). The
  flat body (`4275a0`, which loads `[this+c8]`, then `+c`, then `+184`)
  rejected every typed array as a record. It accepts a heap allocation
  that carries its record backing, as the saved-clothing rebuild already did.
- **The change notice.** `TakeOffAll` passes that same XBallz to
  `ClothesAddBallzChanged` (`454570`, `428e58`/`429037`). The container asked a
  legacy frame-key service for it, which the production world does not
  provide. Without that service it passes the XBallz itself, as the
  geometry reload already did.
- **Added-ball textures.** The bow's added balls reach `46e5e0`, which checks
  each ball and paint texture against the LnZ texture vector's slots
  (`cmp [edi+ecx*4],0` on the `+8cc` pointer). In the shared heap that pointer
  resolves to the raw slot allocation; the check reads it as pointer
  words.

Saving keeps the clothes. The adult and juvenile LnZ texts in a `.pet` carry no
clothing section, because `46f580` writes one only for a bound LnZ (see
[quirks](../original-game/quirks.md#a-saved-pets-clothes-are-not-in-its-lnz-text)). The worn
garments are the seventeen descriptor slots that follow the juvenile LnZ.

Evidence: `check_browser_native_adoption_flow.py --clothed` adopts each clothed
breed by Pick A Pet and a Scottie stray steered at the `4ddfe0` call boundary.
In the latest run all six adoptions completed and saved. The female Bulldog
wore the Red Sweater: one flat row, bound to her Ballz, eight masked balls
textured from the garment's two slots, and the saved slots naming
`\Resource\Clothes\Red Sweater.clo`. The other five pets were undressed
variants (the Chinchilla Persian was male). In a separate `--breed Bulldog`
run, a screenshot taken before Adopt Now showed the male Bulldog drawn in the
Pink Sweater, and his saved slot held category 1 (Shirt) with that file.
Before the fixes, a Bulldog chosen
in Pick A Pet stopped at the flat body, then at the change notice, and a
dressed Chinchilla Persian stray stopped in `46e5e0`. JS regressions:
`native-lnz-clothing-flat-attachment.test.mjs` (container attach/detach on
shared-heap storage) and `native-lnz-added-balls.test.mjs` (shared-heap slot
vector). Byte evidence: `test_native_lnz_clothing_flat_attachment.py` pins the
exported `DoPutOn`, `TakeOffAll` and `ClothesAddBallzChanged` addresses, the
receiver loads and the notice argument; `test_native_lnz_added_balls.py` pins
the raw slot comparison.

## Adoption Center slot messages

Pressing a slot button whose slot holds a pet calls `401b40`
(`WarnErr::WarningMessageWithShutoff`) from Sprite_Adpt input (`4dda14`, type
`0x13`, title string `0x1586`, prolog `0x1589`, "don't show again" byte at
DlgGlobals `+0x167`). Adopt Now with both slots empty calls `401220` (`4dda99`,
type `0x14`, strings `0x1587`/`0x1589`). Both are reached inside the world
update, which runs inside `DoWM_TIMER`, and neither opens a modal there. With
byte `6587d0` set, `401b40` formats its texts into `6444a8`/`6448a8`
(prolog plus the type's format string `0x15df`+type, then the title), queues
shell request 7 through `406280`, keeps the type in `658688` and returns −2;
`401220` stores its string IDs and style and queues request 6. The command pass
(`402fb0`) then runs `401a80` (`EngineWarningWithShutoff`, request 7, style 0)
or `4011e0` (`EngineErrorMessage`, request 6, `401000`) outside the world
update. So no world-update suspension is needed: the original's own design
defers both messages to the command pass, where the port already yields dialogs
the way Adopt Now does. `native-warning-message.js` ports `401b40`, `401a80`,
`4011e0` and the dialog 176 procedure `4014f0`; Sprite_Adpt input runs the
deferring bodies and fails explicitly if one ever tried to open a modal.

Dialog 176 (`4014f0`): `WM_SETFONT` keeps the font in `658668`.
`WM_INITDIALOG` turns the style into flags in `658678` (4 → 1, 1 → 2, 5 → 4,
`0x40000` → 8 topmost), unchecks "Don't Show this Message Again" (1105), sets
the text (1106) and title from the stored strings, hides OK when any of the
low three flags is set and Yes/No otherwise, and relabels them "OK"/"Cancel"
or "Retry"/"Cancel". It measures the text with `DrawTextA(DT_CALCRECT |
DT_WORDBREAK)` in the dialog font, fits the text control to it plus 4 pixels
and moves the buttons and checkbox up by the unused height, shrinking the
dialog. Every close stores the inverse of the checkbox in the shut-off byte,
invalidates the main window under the dialog and ends with the button's result
(Yes → 1 with flag 2, 4 with flag 4; No → 2 with flags 6; Close → 7 or 2).
With the byte cleared, the next `401b40` for that message returns −1 at once.

The browser dialog platform gained checkbox buttons (`CheckDlgButton`,
`IsDlgButtonChecked`), `SetWindowTextA` and `GetClientRect` on controls, and
the UI resource bundle v4 carries dialog 176. The `DrawTextA` measurement uses
the dialog GDI layer's Canvas text, not Windows-verified metrics.

Evidence: `test_native_warning_message.py` pins the three bodies and exports,
both Sprite_Adpt call sites, the `6587d0` deferral in `401b40` and `401220`,
commands 6 and 7, `4011e0` and the dialog procedure's flags, results and
layout. `native-warning-message.test.mjs` covers the deferral, the shut-off
return, both commands and the dialog for four styles.
`check_browser_native_adoption_slot_message.py` presses an occupied slot on the
production page and requires dialog 176, then closes it with the checkbox set
and requires that the next press opens nothing.

The Case's two name tags (RunClicks `4e17a0` cases 0 and 1) make the same call
when their slot holds a pet that is out: `401b40` with type `0x13`, strings
`0x1586`/`0x1589` and the same shut-off byte, `Get_DlgGlobals` (`478410`)
`+0x167`, so the Adoption Center's checkbox silences both. The Case input runs the deferring `401b40`
body of `native-warning-message.js` with `getNativeApplicationGlobals` (the
live `478410` owner), as Sprite_Adpt input does. Inside `DoWM_TIMER` it queues
shell request 7, and the command pass opens dialog 176. The click sound
(`+2a4`) follows either branch, as in the original.

## Adoption starter toy retirement

Milk Bottle, Bone, Rubber Star Ball and Yarn Ball use their original scalar
wrappers, displaced observer heads and conditional outer allocation release.
Milk and Bone retire their owned LnZ through Edible `4ec0e0`, then the shared
Toy animation owner and Alpo resources. Both balls inline that Toy body, as
do the Chew, flying-disk, Beach Ball, Scarecrow Ragdoll and Unicorn modules.
Their displaced reference head comes from the constructed layout (`3c68`,
`3cc0` and `3c78`; the ragdolls use the chew layout's `3c68`). The ragdolls'
module filmstrips (tables `100034a0`/`1000347c`) are destroyed like the
other module filmstrips.

## Bugs

- [Pet icons crossed the button edge](bugs/port/adoption-button-icons.md) (port)
- [The pet name is filtered only while typing](bugs/original/pet-name-filtered-only-while-typing.md) (original game): A pasted pet name bypasses the filter of file-name characters.
- [Pick A Pet pauses the breed folders](bugs/original/pick-a-pet-leaves-the-breed-folders-paused.md) (original game): Closing Pick A Pet without a choice leaves the breed folder watchers paused (inferred).
- [Earning the Happy Pet Certificate stopped the game](bugs/port/earning-the-certificate-stopped-the-game.md) (port): Before the dialog was ported, earning the certificate stopped the game.
- [A press over the game was dropped during a save](../interface/bugs/port/a-press-during-a-save-was-dropped.md) (port): A press over the game during a durable write was dropped.
- [A press on the name tag of a pet that was out stopped the game](../world/bugs/port/case-name-tag-press-stopped-the-game.md) (port): The Case input called two world services that were never written.
- [A biorhythm event in the Adoption Center stopped the game](bugs/port/biorhythm-event-in-the-adoption-center-stopped-the-game.md) (port): The biorhythm router lacked +790.
