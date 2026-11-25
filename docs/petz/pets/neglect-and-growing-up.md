# Neglect, running away and growing up

[Documentation](../../README.md) | [Pets](README.md)

The original neglect rules, the Petz Care Alert and running away, with the port's optional protection, the neglect cheats and growing up while the game is closed.

## Independent neglect protection

Options > Behavior Options, under Extra Options, has separate **Prevent neglect
while put away** and **Prevent neglect while game is closed** switches, both
off by default (earlier builds had them in General Options' Pets group;
their stored keys did not change).
The first records protected time while a saved pet is absent from the current
room; the second records the closed-game interval following a checkpoint that
had that option enabled. An active room pet does not receive put-away credit.

The original elapsed-care penalties run only during launch registry
normalization (`4d982f`–`4d9ae2`). Its two timestamp channels track play and
feeding, not the two kinds of absence. The browser timing ledger therefore
records protected spans per pet GUID and subtracts their overlap independently
from each original elapsed-day comparison. Native thresholds, neglect amounts
and timestamp updates then run normally on the remaining unprotected time.
The separate live discipline and cursor-interaction paths are unchanged.

`web/petz/native-neglect-protection.js` keeps this metadata outside pet saves.
Adjacent spans merge; spans older than relevant care timestamps and removed
pet records are pruned. Reset rooms/settings keeps earned credits while
resetting future protection; deleting all pets clears the ledger. Checkpoints
occur periodically, at preference changes
and saves, and before confirmed Close. Protected time remains credited after
a switch is turned off, while new unprotected time can still accumulate.
No pre-tracking history is invented for imported pets. An abrupt stop can
leave up to the checkpoint interval unrecorded. Existing neglect is not reset;
age, growth, other needs and the original pet/genome formats are unchanged.

The Behavior Options panel applies the two switches as they are changed. OK,
Escape and the window's X keep them; Cancel restores the opening choices.
The setting defaults, browser keys and availability controls are documented in
[deployment settings](../../setup/deployment-settings.md). See
[neglect timing tests](../testing/adoption-and-pet-files.md#independent-neglect-protection).

## Growing up while the game is closed (port addition, deliberate deviation, off by default)

*From the original's code and the port's modules that follow it. The tests
named below were written with the change and
had not been run when this was written.*

**The original.** Shell start-up (`4795c0..479b3d`,
`native-shell-startup.js`) reads the option `Time Last Launched` into Shell
`+360`, takes the day of the year (`tm_yday`) of `localtime` for this
launch's time (Shell `+35c`, set by the Shell constructor) and for `+360`,
and sets the new-day byte `+364` when the two differ. It then loads the
adopted pets (`4d93d0`) and only afterwards writes `+35c` back as
`Time Last Launched`. With no stored option `+360` keeps the constructor's
value, this launch's time, so a first run is not a new day. The end of the
loading (`4d982f..4d9ae2`, `native-pet-registry-normalization.js`) gives every
pet in the registry, the newborns carried in a mother's file included, one
growth step when `+364` is set: biorhythm 8 plus 3 while it is 12 or less,
plus 6 above that, capped at 100, and the pet's changed byte `+4`. A week
away is therefore one step. (Pregnancy is different: `IsOffspringDue`
`57eb30` compares real time and so passes while the game is closed.)

**The switch.** Options > Behavior Options > Extra Options > **Petz grow up while
game is closed** (`petz-port.grow-while-away`, deployment default
`PETZ_GROW_WHILE_AWAY`, control key
`menu.options.behavior_options.grow_while_away`, earlier
`menu.options.general_options.grow_while_away`, which is still accepted; see
[deployment settings](../../setup/deployment-settings.md)). The game reads it as
`world.nativeGrowWhileAway` at that step only, so a change applies at the
next start.

**On.** When `+364` is set, the same step runs N times for each pet, each
time by the original rule on the value the pet then has. N is the number of
calendar days from `+360` to `+35c`, counted on the dates of the same
`localtime`; both are still in the Shell at that point, because the option is
rewritten only after the loading. One day away is exactly the original step.
N is at most 20: twenty steps take growth 0 to 100, so a longer absence could
change nothing more. A count below one (the clock was set back), a `+360` of
zero and a date that cannot be read give the one original step. Nothing else
is added: the same pets are covered, the changed byte is set once, no random
number is drawn and no save is written beyond what the original step causes.
What follows a growth change is the game's own: a pet's next update rebuilds
its geometry (`HandleBiorhythms` `51e410`), and a dependent newborn that has
reached 12 is made independent when its mother's family next comes out
(`4d1590`), which a newborn reaches after four days away in one start
where the original needs four new-day starts.

**Off.** The original step, unchanged: the Shell dates are not read and
`localtime` is not called. The original's own limit stays: `+364` compares
only the day of the year, so a start on the same date a year later is not a
new day and adds no step.

**On, and `+364` not set.** The two dates are read once for the whole
registry. A full calendar difference of one day or more counts as a new day
even when `+364` is clear, so a start on the same date a year later grows
the pets (found in a review of the change). A start on the same calendar day changes
nothing.

Tests: `tests/petz/browser-grow-while-away.test.mjs` (the step count, the
3/6 boundary, the cap, clock changes, the unchanged off path, the General
Options box, the deployment default, Reset Game and Back Up) and
`tests.petz.test_runtime_config`.

## Neglect, running away and the neglect cheats

*From the original's code (the decompiled `Petz 5.exe` and the port's modules
that follow it); the browser behaviour is checked as described in
[testing](../testing/cheats.md#neglect-and-removal-cheats).*

- **The counter.** Neglect is biorhythm 7 of PetzInfo (`+9b0`, trait at
  `+134`), 0–100. A new pet starts at 0 (`LoadPetBiorhythms`, `57db10`).
  `InitNewPetSprite` (`57e7d0`) gives each pet its own runaway limit at `+28`
  (a random 80–100), neglect steps of 10 at `+c` (play) and `+10` (feeding),
  a play reward of 10 at `+18` and channel caps of 101 at `+20`/`+24`.
- **How it grows.** Two care-time pairs: `+30`/`+34` for play and `+38`/`+3c`
  for feeding. `GotPlayedWith` (`520630`) applies the play reward `+18` to
  neglect (trait method `+18`) when a day has passed since `+30`, then sets
  `+30` (and `+44`) to now;
  `PetJustAteSomething` (`4fe890`) sets `+38`. `UpdatePetsStuff` (`4d9f00`)
  sets `+34`/`+3c` to now when a day has passed since `+30`/`+38`. At launch
  the registry normalization (`4d982f`–`4d9ae2`,
  `native-pet-registry-normalization.js`) adds the step to neglect for each
  channel whose two times are a day or more apart and whose second time is a
  day or more old, unless the pet is a dependent newborn or a mother of one;
  then the first time takes the second. The two neglect protection options
  only discount time in these comparisons.
- **When a pet runs away.** `PetzInfo::GetIsRunaway` (`4db3b0`) is true when
  neglect is at or above `+28` and `+5bc6c` is not 2, for an independent pet
  without a newborn; the first time it records the date (`GetSystemTime`) at
  `+5bc70`. For a dependent newborn or a mother of one it sets neglect to half
  the limit and is false. It is read by the Case's pet list (`4e3420`, a mark
  on the row), the Profile's pet popup (`412e50`), the world's choice of a pet
  to bring out (`4f2770`: a runaway is never brought out), the Adoption
  Center's Lost and Found board (`ENV2150`: runaways a day or a week after
  that date) and, decisively, `ThisPetIsStillHere` (`415900`) when the player
  takes the pet out of the Case: dialog 180 (**Runaway Petz**, "I
  understand"), then the file moves from Adopted Petz to RunAway Petz
  (numbered from 2 when the name is taken) and the roster rows are erased.
  The file keeps its bytes. A pet out in a room is never checked; it leaves
  only through the Case.
- **On the board.** A runaway reaches the Lost and Found board only while it
  is still in the roster, that is, while the player leaves it in the Case:
  neglect grows at launch until it reaches the limit, and the first
  `GetIsRunaway` call records the date (UTC, `GetSystemTime`, in the port as
  in the original). The board is the Adoption Center's small cork board right
  of the building (SmallPost, Area `+c74`). While its large board is closed,
  every 20 updates it runs `GetIsRunaway` on every roster pet (a pet out in a
  room included) and lists at most four whose date is at least a day old
  (`+5bc6c` 0) or a week old (`+5bc6c` 1), comparing only month and day of
  the month in UTC (`ENV2150`): a pet dated in December is not listed in
  January until the day of the month passes. Each listed pet is a small
  frame on the board.
- **Coming back.** Pressing a listed frame opens the large board (LargePost)
  with each pet's picture; opening it reads the large board's bounds through
  its Filmstrip's XAbstractDraw interface (`+8` slot `+c`, `10001ff6`:
  `Petz5Filmstrip::GetBounds`, `439490`, frame zero) and gives the large
  board that rectangle moved by its offset (`+3c6c`, `+3c70`) as its drawing
  rectangle. Two of those stores (`10002035`/`10002039`) come after the
  argument push at `10002034`, so their `esp` offsets name the top and right
  of the same rectangle; the board is drawn whole. Pressing a picture
  (`10001456`) calls `DoShellRequestReadoptPetz` (`409f40`), which queues
  Shell request 17 with the PetzInfo at `+10`; the command pass (`402fb0`)
  runs `DoReAdoptPet` (`40a220`): a message box with no owner, "Do you want
  to re-adopt me? This will be your last chance!" (`0x20a5`), caption
  "Warning!" (`0x20a6`), Yes and No (`MB_YESNO|MB_ICONQUESTION`). No changes
  nothing. Yes runs `4db370`: neglect is set through the trait setter to half
  the pet's limit (`+28 / 2`, truncated), `+5bc6c` goes up by 1 and the date
  `+5bc70` is cleared. Nothing else happens then. The pet stays in the Case
  and comes out normally, as it is no longer a runaway. Its file changes only
  with the roster save (`4da0f0`: Close game or File → Save Petz; the
  browser's periodic autosave does not save pets in the Case), so a page
  closed before that brings it back as a runaway. The open large board keeps
  the picture until it is closed by a press on the board away from the
  pictures; pressing the picture again asks again, and a second Yes counts a
  second return. Once it is closed, the small board's next refresh drops the
  pet. After two returns (`+5bc6c` 2) the pet never runs away again, so it is
  never on the board. A file in RunAway Petz has no way back in the game.
  The port's code is `web/petz/native-lost-pet-readoption.js` (`409f40`, `40a220`,
  `4db370`), called from the board's input (`native-adoption-background-update.js`)
  and from request 17 in `native-application-commands.js`.
  A message box ends the game window's mouse capture when it opens. Windows
  sends `WM_CANCELMODE` to the active window when a message box is displayed
  ([WM_CANCELMODE](https://learn.microsoft.com/en-us/windows/win32/winmsg/wm-cancelmode));
  the port's message box (`browser-native-error-dialog.js`, `cancelMode`)
  sends it, before the box is shown, to the game window that holds the
  capture. The main window's handling (case `0x1f` in
  `native-application-messages.js`; the original `403590` has no such case
  and leaves the message to DefWindowProc, which releases the capture) cancels
  pointer input, clears App `+2c..+2f` and releases the capture. A press that
  opens a message box before its button-up has reached the game (a held press
  on the picture, and in the worker runtime sometimes a quick click)
  therefore ends when the box opens, and a mouse click on Yes or No reaches
  only the box. This holds for every message box (the `message-box` and
  retry intents and the game's MessageBox hook all open the same box). Modal
  dialogs opened with DialogBox do not send it.

**Cheat Options' neglect cheats** (port additions,
`web/petz/browser-cheat-neglect.js`) drive these paths for a pet out in the game or
in the Case:

- *Neglect* refuses a dependent newborn, a mother of one and a pet with
  `+5bc6c` 2, then sets neglect to `+28` through the trait setter. A pet that
  is out is put away as `Area::HidePetz` (`4af5f0`) does it (Pet `+6c(1)`, then
  the scene changes, `4ce070`, delete and save it, `4d0220`); a pet in the
  Case is saved (`4d9d20`) so its file holds the new neglect. Then `415900`
  runs for it, with its dialog, and the pet ends in RunAway Petz with neglect
  at its limit and its date recorded.
- *Delete* (`remove` in the same module; File > Local Files' Petz folder, which
  took it over from Cheat Options' Delete pet..., through
  `web/petz/browser-local-files-pets.js`) puts a pet that is out away the same way,
  then runs the shared removal `removeNativeRosterPetTask`
  (`web/petz/native-pet-removal.js`): the Petz
  Profile's Return (`40def0`) with its two questions answered, the file move
  to Returned Petz replaced by a delete, then the Case re-index (`4e4ff0`).
  That frees, in the original's order, the pet's sprite (with what it held,
  its Case slot reference and its scene membership, through the scene
  changes), then its file, its roster descriptor and its intrusive PetzInfo
  reference (the vector is shortened or rebuilt at its capacity), the adopted
  count (`47a460`) and the Case slot indices. Other pets' relationship rows
  about it are kept, as the original's Return and runaway keep them. The
  Adoption Center's rehoming uses the same removal.
- *Reset neglect* writes neglect 0, `+30`, `+34`, `+38` and `+3c` to now and
  clears `+5bc70`, then saves the pet. These are every value the runaway test
  and the launch growth read apart from the limit `+28` and the history
  `+5bc6c`, which are left as they are; the protection ledger then has nothing
  older to credit.
- *Restore* takes a file from RunAway Petz or from Returned Petz back to
  Adopted Petz under the directory watcher's hold (as File > Import From
  does), runs the folder rescan (`41c510`), gives the pet a free id if a scene
  pet holds its old one, resets its neglect as above and saves it. It is
  then an ordinary pet in the Case. The Petz Profile's Return (`40def0`)
  changes only what the move needs: it refuses a dependent newborn, a mother
  of one and a pet that is out (error 0x49), creates Returned Petz, moves the
  file unchanged (numbered from 2 when the name is taken) with the directory
  watcher held, erases the roster descriptor and PetzInfo reference, and
  updates the adopted count (`47a460`); its caller re-indexes the Case slots
  (`4e4ff0`). The file's contents, the owner, the adoption record and other
  pets' relationship rows are untouched, and there is no "returned" marker,
  so moving the file back and the rescan are all a returned pet needs; its
  neglect is reset as well because its care times are as old as its return.
  Files whose GUID (LoadInfo header `+320`) matches a roster pet are not
  offered.

## Petz Care Alert

`40fef0` opens dialog 177 (procedure `40f1f0`) before naming whenever more than
two pets are adopted (`cmp [66aa04],2; jle` at `40ff84`), so the fourth
adoption is the first to see it. `native-adoption-dialogs.js` ports the
procedure:

- `WM_SETFONT` keeps the dialog font in `658f3c`. The browser dialog platform
  sends it before `WM_INITDIALOG` for `DS_SETFONT` templates, as Windows
  does, with the template font.
- `WM_INITDIALOG` plays cursor sound `0x13`, keeps the adopted count in
  `658f8c` and allows up to 9 portraits. Below a 750-pixel shell rectangle
  (`+29c`) the limit is 6 when the large-font byte (`659534+9`) is set, and
  below 580 pixels 3 fewer again. It shows the smaller of the count and the
  limit (`658cec`).
- `40ee80` writes each adopted name (LoadInfo row `+2`) into labels `0x47e`+i.
  A name wider than label `0x47e` is cut to the longest prefix that fits with
  `"..."`, measured as `"MM..."` minus `"MM"`.
- `40f060` closes up whole empty rows: it moves the nine controls below the
  grid up by `(9 − shown) / 3` rows of 67 dialog units, hides cells
  `0x474`+i and `0x47e`+i from the first empty one, and shortens the dialog.
- The count text (control `0x488`, `%d`) comes from the template when every
  pet fits (hiding `0x48b`, `0x48a` and `0x48f`) or from string `0x1bcd`
  otherwise (hiding `0x489` and `0x48e`).
- `WM_PAINT` draws each adopted pet's picture (registry row `+c`, its `+1404`
  XDib, `46d940`) into cell `0x474`+i through the dialog GDI layer (`41a0a0`).
- Proceed (1) and Cancel (2) end the dialog with 1 and 0 through `401ef0`, as
  does `WM_CLOSE` with 0. Cancel makes `40fef0` skip that pet's naming.

The browser platform gained `MapDialogRect`, `SetWindowPos` (for the dialog and
its controls, `SWP_NOZORDER` with `NOSIZE`/`NOMOVE`/`NOACTIVATE`) and the
font message. Name widths use the same Canvas text measurement as the pledge.

Evidence: `test_native_adoption_care_alert.py` pins the three bodies, the
gate in `40fef0`, the dispatch, the limits, the texts, the paint loop and the
row arithmetic. `native-adoption-dialogs.test.mjs` covers the name cut, the
row closing, both text branches, the height and large-font limits and
portrait painting. `check_browser_native_care_alert.py` adopts two pets, then
one, then reaches the alert on the production page (between rounds it requests
the Adoption Center through the original `SetArea`, `4ceb10`). The last run
showed "you already have 3 Petz", the three names, three painted portraits and a
dialog shortened to 321 pixels; Cancel adopted nothing, and Proceed on the next
alert led to naming and a fourth saved pet.

## Bugs

- [A click on a message box also reached the game](../interface/bugs/port/a-click-on-a-message-box-reached-the-game.md) (port): The message box did not end the game's capture, so the click reached the game too.
