# The Help menu and Petz Profile

[Documentation](../../README.md) | [Interface](README.md)

The Help menu, row by row, with what the player sees and how each row is ported, and the Petz Profile window with
its buttons and the original routines behind them.

## Help menu

The Help menu has the original rows in the original order: **Help...**, a
separator, **How To Order...**, **Startup Screens...**, a separator,
**About Area...** and **About...**, with the port's **Report a Bug...** after
Help..., **About Host...** after About Area and **Licence...** after About.
This deployment hides How To Order and
Startup Screens. The rows and their links are editable in
`web/content/help-menu.json` in the code repository; see
[editable Help and About](../../setup/deployment-menus-and-routes.md#editable-help-and-about) for
the format and deployment restrictions.

All five Help items run on the production page with real input, in both
runtimes. The `4046b0` jump table (index `404e84`, targets `404e40`) sends
`0x4e34` to `404d23`, `0x4e35` to `404d42`, `0x4e36` to `404d65`, `0x4e38`
to `404d88` and `0x4e39` to `404da2`. `0x4e37` has no arm; it is the menu
separator. `native-application-menu-command.js` runs each arm.

The game world holds still while About, About Area and the Intro pages are
open, as for the other dialogs.

### Help...

**Help...** opens the help inside the game area, standing in for Windows
Help. It shows the game's own help file (Petz5.hlp and its contents file),
which the asset import converts from the installation; nothing from it is
stored in the code or documentation repositories. It looks like WinHelp 4 on
Windows 2000, in the classic colours and metrics of the game's other dialogs
(see [How the game's dialogs look](../../interface/page-and-windows.md#how-the-games-dialogs-look)):
- **Help...** first shows the **Help Topics** dialog ("Help Topics: Petz 5
  Help System") by itself, on the tab you used last (Contents the first
  time), as Windows Help does when it opens a help file that has a contents
  file. Cancel there closes the help. Its Contents tab ("Click a book, and
  then click Open. Or click another tab, such as Index.") is a white tree
  with closed and open book icons and "?" page icons. It has two open
  books: **Petz Reframed** with a row for each of the port's own help
  pages ([below](#the-ports-help-pages)), and
  **Petz 5 Original** with the help file's books and topics. The Index tab
  ("1 Type the first few letters of the word you're looking for." / "2 Click
  the index entry you want, and then click Display.") lists the original
  keywords and the titles of the port's pages. The **Find** tab searches the words
  of every topic, the port's pages included; its three steps are described below. The buttons are Display (Open or Close for a selected book),
  Print... (the selected topic, or every topic in a selected book) and
  Cancel.
- The **topic window** has the caption "Petz 5 Help System" with its close
  button, the WinHelp button bar (Help Topics, Back, Options, `<<`, `>>`),
  and the topic's yellow heading over its white text, in the original fonts
  with the original bullet pictures. Green underlined text jumps to another
  topic; the web addresses open in a new browser tab. Back, `<<` and `>>`
  move through the history and the original browse order. **Options**
  opens the Windows Help Options menu, of which Print Topic... is offered (below).

Both windows move by their captions and stay wholly inside the game area;
both resize by the size grip in their corner, the one every port popup window
has (the topic window down to 320 by 240 pixels, Help Topics down to the size it
opened at; [Resizing a window by its
grip](../../interface/page-and-windows.md#resizing-a-window-by-its-grip)). The close button (×) closes the
help; Cancel closes the Help Topics dialog (and the help, when no topic
window is open). Escape does in Help Topics what Cancel does and in the topic
window what the close button does. The game keeps running
while the help is open, as it does beside Windows Help.
The port's own help is a set of short pages, one topic each
(`web/content/help/<name>.md`, in the order of `web/content/help/contents.json`). They are drawn in the original
topics' own styles: the title in the yellow heading, the text in the help file's fonts, numbered steps, the help
file's bullet picture and the magenta notes; `<<` and `>>` browse them in their book's order
([The port's help pages](#the-ports-help-pages)). Edit a page or the list, close the help and open it again to see
the change; no server restart is needed. Each port window with a **Help** button opens its own page
([below](#help-buttons-of-the-ports-windows)).
The Help buttons in General Options and on the Intro pages open the same
help above the current native modal dialogs. Opening or requesting Help again
recomputes its stacking position, including above a newly opened nested dialog.
Closing Help leaves the underlying dialog open and interactive. See
[Help modal stacking](../testing/mobile-layout.md#help-modal-stacking).
If the help packet is missing, the window says so; `python -m tools.petz.assets build` makes it (see
[Running the game](../../setup/assets-and-running.md)).

The viewer prepares at most one picture at a time on phone-class devices and two on larger devices. A failed picture cancels the other pending decodes and names the failed picture. Returning to a topic reuses its image URLs. Older manuals with base64 bitmap data also reuse the decoded picture when the same illustration appears twice.

Opening Help retries a failed resource load. Closing the window while a load is pending prevents a late result from showing it again. A read of the port's pages also checks which open request is still current before it replaces them.

**The original command (`0x4e34`).** The arm calls `DoHelpThing(0)` (`40a080`, already
ported in `native-application-help.js`):

- It builds `<root>\petz5.hlp` with `%s%s` from Shell `+38` and one of
  strings `0x1eb0`, `0x1eb1` and `0x1eb2`, which are all `\petz5.hlp`.
- It calls `WinHelpA(main window, path, HELP_FORCEFILE, 0)`, then
  `HELP_CONTENTS` if that fails. `DoHelpThing(1)` would send `HELP_QUIT`.
- The demo build (Shell `+30` zero) opens "Retail Only Feature" dialog 172
  instead.

The other callers are the Help (9) buttons of General Options (`40b0b0`), the
Intro pages (`419240`) and the import confirmation (`4c5980`), and shell
request 0 in `HandleShlRequests` (`402fb0`). No `CommandList::Push` site was
found that queues request 0. There is no F1 handling: `DoWndProc` (`403590`)
answers `WM_KEYDOWN` only for the space bar, and accelerator table 125 has
only Ctrl+letter rows, none for `0x4e34`. `WinHelpA` has no other callers;
its import (`5a760c`) is read only at `40a1c7` and `40a1e7`.

A browser cannot run WinHelp. `browser-windows-shell-platform.js` hands
each `WinHelpA` call to the page (`onHelpRequest`; the worker posts it). It
returns 1 once the request is delivered, as WinHelp does once it has started.
The page's help viewer stands in for WinHelp. It is the viewer both games share (`web/shared/browser-help-viewer.js`;
Petz 5 gives it `PETZ_HELP` of `web/petz/browser-help-content.js`: its help file, the yellow of its title band and its
strings), and Oddballz shows its own original help in it ([Oddballz's Help](../../oddballz/page-and-dialogs.md#help)):

- `HELP_FORCEFILE` opens the file if it is not already open; if it is open,
  nothing happens (Microsoft's `WinHelpA` documentation: "If the incorrect
  help file is being displayed, WinHelp opens the correct one; otherwise,
  there is no action"). Opening Petz 5.hlp, which has a contents file (its
  `|SYSTEM` record 10 names `Petz 5.cnt`), shows the Help Topics dialog by
  itself, with no topic window behind it, on the tab used last (Contents the
  first time). Cancel then ends the help, as closing Help Topics ends WinHelp
  when no topic window is open. The Help Topics button also returns to the
  tab used last. `HELP_CONTENTS` shows the default topic, and `HELP_QUIT`
  closes the window. A file other than `petz5.hlp` shows "Cannot find the
  ... file."

  Evidence and limits:
  - Microsoft's `WinHelpA` reference gives the `HELP_FORCEFILE` rule above.
    The Windows 3.1 Help Authoring Guide adds that WinHelp then shows the
    `CONTENTS` topic of `[OPTIONS]`. That was WinHelp 3.1, which had no
    `.cnt` file and no Help Topics dialog.
  - Third-party Windows 95-era notes agree that a help file with a `.cnt`
    "will normally open at the Contents tab" in a "Contents/Search/Find
    dialog" (J. Carroll, "Adding a CNT to a WinHelp3 file"). They also say
    that the Contents tab is on top at the first call and the most recently
    used tab is shown after that (the Progress `SYSTEM-HELP` and Dragon
    scripting references for `HELP_FINDER`).
  - The rule that `HELP_FORCEFILE` shows the Help Topics dialog alone, with no
    main window behind it, comes from how WinHelp 4 opens a `.hlp` file that
    has a `.cnt` (for example by double-clicking it). It has not been checked
    against the program itself. Windows 11 ships only the 12 KB
    `winhlp32.exe` stub, and Wine's `winhlp32` leaves `HELP_FORCEFILE`
    unhandled (`/* case HELP_FORCEFILE:*/`) and has no Help Topics dialog, so
    neither can be run as a reference. WinHelp keeps the last tab in the
    file's `.gid`, so it survives a restart. The viewer keeps it only until
    the page reloads.
- It shows the topic's non-scrolling region above its scrolling region, with
  the original fonts, spacing and indents and the four bullet pictures.
- Jumps open their topic and scroll to the paragraph their context names (Web
  Menu is in the middle of Options Menu). The 6 `JumpHtml` macros open their
  address in a new browser tab.
- Back, `<<` and `>>` follow the history and the browse sequence. Help
  Topics has three tabs: Contents (the `.cnt` books and topics), Index (the
  257 keywords) and Find. A keyword shared by several topics lists them.
- **Find** (`web/shared/browser-help-find.js`) is WinHelp 4's full-text search. WinHelp
  builds a word list (`.fts`) the first time Find is used: Microsoft KB
  Q141177 says "The Creating Word List dialog box will appear if it is your
  first time using the Find tab". The viewer builds its list when the tab
  first opens. The tab shows "Creating word list..." for that moment, and
  the list is kept for the rest of the page session. The list covers every
  titled topic: the title, the non-scrolling region and the text, including
  link texts. The port's own page is included, and the list is rebuilt for
  that page alone when it is reread. Topics 73 to 75, which have no title,
  are left out.
  The tab has WinHelp 4's layout:
  1. "1  Type the word(s) you want to find", with **Clear** beside it.
  2. "2  Select some matching words to narrow your search". This is the
     words that begin with the last typed word, all highlighted until some
     are picked (a click picks one, Ctrl+click adds or removes one), with a
     greyed **Options...** beside it.
  3. "3  Click a topic, then click Display". This is the topics that contain
     every typed word, sorted by title, beside greyed **Find Similar...**,
     **Find Now** and greyed **Rebuild...**.

  A status line shows "N Topics Found" and "All words, Begin, Auto, Pause",
  WinHelp 4's default options: all the words, words that begin with the
  typed characters, and a search that runs as you type. With nothing typed,
  the tab lists every word and every topic.
  Limits: the layout, word tokenizing (runs of letters and digits with inner
  apostrophes, case-folded), word case and the order of the topics found are
  not compared with WinHelp. The Find Setup Wizard's choices, Find Options,
  Find Similar and Rebuild are not offered.
- **Print.** The topic window's **Options** button opens WinHelp 4's Options
  menu: Annotate..., Copy, Print Topic..., Font, Keep Help on Top and Use
  System Colors. Only Print Topic... is offered; the others are greyed. The
  Help Topics dialog's **Print...** prints the selected topic, or every topic
  of a selected book, in contents order. It is greyed until a topic or book
  is chosen, and for an index keyword that has several topics. Both print
  with the browser's own print (`window.print()`). A print stylesheet hides
  everything but a print area added to the page while the help prints: the
  topics, each with its non-scrolling region and then its text, in the
  topic's own fonts, indents and bullet pictures. There is no window or
  coloured region, and each topic after the first starts a new page. The
  flag is cleared on `afterprint`, so printing the page in any other way
  prints the game page as before. WinHelp's printed page layout (margins,
  headers, page breaks between topics) is not compared.
- Port addition: the port's own help pages become topics after the file's own
  (`browserHelpPortTopic` in `web/shared/browser-help-pages.js`, the viewer's
  `portPages`), drawn with the file's own paragraph styles
  ([The port's help pages](#the-ports-help-pages)). They are reread at each
  opening, and a page the shorter list of a later opening no longer has leaves
  the help, Back's history and the topic window. Contents then starts with two
  open books, "Petz Reframed" (a row for each page, in the list's order) and
  "Petz 5 Original" (the file's contents one level deeper), and the Index lists
  each page under its title. `<<` and `>>` browse the pages in the book's
  order: the first page has no `<<` and the last no `>>`.
- The viewer draws WinHelp 4's two windows with the shared classic dialog
  style (`browser-classic-dialog-style.js`): the topic window (caption and
  close button, the Help Topics / Back / Options / `<<` / `>>` button bar, a
  sunken white topic area, resized by the port windows' shared size grip,
  `browser-window-resize.js`, where it was the browser's own CSS resize
  handle) and the Help Topics dialog (a tab
  control with Contents, Index and Find, a white tree with book and page
  icons, the keyword list or the Find lists, Display/Open/Close, Print... and
  Cancel, resized by the same grip: its lists take the height). Help Topics
  stands 99 pixels in from the right and 100 down, moved in where a game area
  is narrower or lower than that leaves room for (Oddballz's, on a phone). The icons and the help file's bitmaps are `blob:` URLs: the page's
  Content-Security-Policy (`img-src 'self' blob:`) blocks `data:` images, so
  `data:` pictures would never appear on the production page. The help file's bitmaps arrive as JPEG XL packages and are rebuilt
  into their BMPs in memory when the help is first opened
  ([the help's pictures](../../formats/jpeg-xl-pictures.md#the-helps-pictures)). A picture whose package does not
  rebuild it is named on the console, the window says the help cannot be loaded, and the page's calm window reports
  it (`Caught: Help viewer`; [errors the game recovers from](../../interface/page-and-windows.md#the-page-around-the-game)).
  The print stylesheet is likewise a constructed sheet adopted by the
  document (`style-src 'self'`). The window layout is not compared with
  WinHelp itself.
- Not offered: Annotate, Copy, Font, Keep Help on Top and Use System Colors
  (greyed in the Options menu), Find Options, Find Similar and Rebuild, and
  the RoboHelp macros in `|SYSTEM` (`RR(RoboEx32.dll...)`,
  `InitWinHelp2000()`). Topics 73 to 75 hold only RoboHelp's hidden embedded
  window (a `0x87` picture of type 5) and are not reachable from the
  contents or from Find.
- While a game dialog is open, the viewer stays behind its modal overlay. Help
  opened from General Options or an Intro page can be read after that dialog
  closes.

The help comes from the installation's own files, kept in the tree's `help/`:

1. The tree holds `Petz5.hlp` and `Petz5.cnt` with their checksums (its pictures as JPEG XL).
2. `python -m tools.petz.assets build` converts them with the WinHelp reader both games share
   (`server/shared/help_resources.py`, given Petz 5's names by `server/petz/native_help_resources.py`) into
   `build/resources/petz/help/petz5-help.json`.
3. The server serves that file at `/api/native-help`, and the page loads it
   when help first opens.

The converter reads these parts of the WinHelp 4 file and the `.cnt`:

- the directory B+ tree, `|SYSTEM`, the uncompressed `|TOPIC` blocks, `|FONT`,
  `|CONTEXT`, `|TTLBTREE` and `|KWBTREE`/`|KWDATA`;
- the four RLE pictures `|bm0`..`|bm3`, written as BMP files.

It checks every topic offset and title against `|TTLBTREE`, and every jump and
every `.cnt` context against `|CONTEXT`. All 73 `.cnt` contexts validate the
context hash. It raises on anything it cannot read: phrase compression,
unknown formatting commands and nested hotspots. (It also reads table rows,
picture hotspots and a help without a `.cnt`, which Oddballz's help has and
Petz 5.hlp has not: its converted help has none of their keys.) Petz 5.hlp has 76
topics, 80 contents rows, 257 keywords, 35 fonts, 167 links (161 jumps, 6
macros) and 266 pictures.

### The port's help pages

Port addition. The port's own help is a set of short pages, one topic each, as the original help is: each page is a
Markdown file `web/content/help/<name>.md`, and `web/content/help/contents.json` (`{"version": 1, "pages": [...]}`)
names them in the order of their Contents book. A name is lower-case letters and digits in words joined by single
hyphens; the page's first `# ` heading is the topic's title (its name, when it has none).

| Page | Title | Opened by, besides Contents, the Index and Find |
| --- | --- | --- |
| `welcome` | Welcome to Petz Reframed | |
| `saving-your-petz` | Saving Your Petz | |
| `sound-and-general-options` | Sound and General Options | |
| `playpen` | The Playpen | |
| `keybind-options` | Keybind Options | its window's Help button |
| `room-items` | Room Items | Help in Scene > Room Items... |
| `behavior-options` | Behavior Options | its window's Help button |
| `hex-options` | Hex Options | its window's Help button |
| `mutation-options` | Mutation Options | its window's Help button |
| `cheat-options` | Toy Case | its window's Help button |
| `breed-tool` | The Breed Tool | the Breed window's Help button |
| `pet-manager` | Pet Manager | its window's Help button |
| `pet-editor` | The Pet Editor | the Editor chooser's Help button |
| `debug-options` | Debug Options | |
| `resetting-the-game` | Resetting the Game | |
| `problems` | Reporting Problems | |

**Written as the original topics are.** A page is about as short as an original topic and speaks to the player:
friendly paragraphs in the second person, a `## ` heading for each part ("Keeping a Copy of Your Petz"), numbered
steps for each thing to do, a bulleted list for a set of choices, and a paragraph that starts with "Note:" for what
must not be missed. Pages hold no routine addresses, file names or developer terms; the technical side is in this
documentation.

**Drawn with the original topics' styles.** `browserHelpPortTopic` (`web/shared/browser-help-pages.js`) has no look of
its own. For each kind of paragraph it takes the first paragraph of that kind in the converted Petz5.hlp and copies its
metrics (space above and below, indents, first-line indent, tab stops) and its font:

- the title: the default topic's non-scrolling paragraph (Comic Sans MS 14 bold), shown in the topic window's yellow
  non-scrolling region, the title band, so that it stays while the text scrolls;
- body text: the default topic's first text paragraph (Comic Sans MS 12). An empty paragraph of this kind comes before
  the text and after each paragraph, heading, list and note, none between the rows of a list, as in the original
  topics;
- a part heading (`## ` or `### `): the first body paragraph that starts in the title's font, as "Putting Your Petz
  Away" in Petz Door;
- a numbered step (`1. `): the first paragraph that starts with a number, a full stop and a tab, with its hanging
  indent;
- a bullet (`- `): the first paragraph that starts with the bullet picture and a tab; picture and tab are copied;
- a note: the first paragraph that starts with "Note:", in its magenta note font;
- bold and italic text: the body font's bold and italic forms in the font table, and a link to a web address the
  `JumpHtml` link of the default topic's www.petz.com link. A form the table lacks joins it once.

A kind the help file does not have is drawn as body text. A page that cannot be read is a topic under its name that
says so; a list that cannot be read is one such topic, `contents`.

**How a page is opened.** Help > Help... shows the pages in Contents, the Index and Find, and `<<` and `>>` browse them;
a port window's Help button opens its own page by name ([below](#help-buttons-of-the-ports-windows)). A page that the
Help row of `help-menu.json` names, as earlier menus name `help.md`, is one more topic before the list's pages
([deployment settings](../../setup/deployment-menus-and-routes.md#editable-help-and-about)). The development server serves the
pages by the bounded `/content/help/<name>.md` route and the list as `/content/help/contents.json`
(`server/shared/server.py`); the production gate (`deploy/server.py`) lets the same paths through, uncached.

### Help buttons of the port's windows

Port addition. A port window whose explanation ran past a couple of lines keeps one short line and has a **Help**
button that opens the window's own page of the help ([above](#the-ports-help-pages)) in front of the window.

| Page | Window | Help button | What the window keeps |
| --- | --- | --- | --- |
| `breed-tool` | [Tools > Breed...](tools-menu.md#the-breed-window) | at the right end of the Refresh row | The chosen parents on Breed or the selected pet and its pregnancy progress on Pregnancy. |
| `pet-editor` | [Tools > Basic Petz Editor...](pet-editor.md#the-chooser) chooser | at the right end of the Refresh row | "Opens a copy of a pet in the editor, which pauses the game." |
| `behavior-options` | [Options > Behavior Options](options-windows.md#behavior-options) | after Cancel | "Untick a goal and that kind of pet no longer starts it by itself." |
| `hex-options` | [Options > Hex Options](options-windows.md#hex-options) | after Cancel | Where to add palette files and what changes for eyelid genes. |
| `mutation-options` | [Options > Mutation Options](options-windows.md#mutation-options) | after Cancel | "Each number is the chance, for every kitten or puppy born, that this part may come out different from its parents. It counts for natural litters and for Tools > Breed." |
| `cheat-options` | [Tools > Toy Case](tools-menu.md#toy-case) | after Close | The result of the last action. |
| `pet-manager` | [Tools > Pet Manager](tools-menu.md#pet-manager) | after Close | "Use File > Save Petz to keep pet changes." |
| `room-items` | [Scene > Room Items...](scene-menu.md#room-items) | after Close | The current room, item list and reason if an item is unavailable. |
| `keybind-options` | [Options > Keybind Options](options-windows.md#options--keybind-options) | after Cancel | "Choose a single key for each control." |

Help follows OK and Cancel, or Close for windows without a rollback.
Breed, Pet Manager, the Editor chooser, Toy Case and Room Items keep Refresh at the left end of the row.
Debug opens `debug-options`. Sound opens `sound-and-general-options` and Hosts opens `hosts-options`.
Buttons are 23 pixels high and at least 75 pixels wide with 6-pixel gaps.

The Breed page explains choosing parents, litter size, age, sex, family trees and managing an existing pregnancy.
The chooser's page covers the pause, the copy and the template pet. Behavior Options explains goals and the
reactions the game starts. Toy Case covers locking and unlocking toys. Keybind Options explains keeping
changes and Cancel.
Hosts Options explains how to call a visitor and send one home. The Toy Case page also explains how to enable a toy in File Manager.

**How a page is opened.**

- The options-panel core (`web/shared/browser-options-panels.js`) takes the game's `help(page, dialog)`.
  `footer(p, {help: page})` adds the Help push button (`dialog.help`), last in the footer's row;
  `footer(p, {help: page, row})` puts it at the right end of `row`, the panel's own last row of buttons (a flex row).
  A game that gives no `help` gets no button: Oddballz's Sound Options, the one panel of this core it uses, has none.
- The Petz 5 page gives `help: (page, over) => helpViewer.page(page, {over})`. The viewer's `page` loads the help as
  Help... does, rereads the port's pages, shows the page of that name from its top (the book's first page for a name
  no page has) and puts the help above the asking window's layer, as it puts it above a native modal dialog. Asked
  while the help is open, the topic shown before goes into Back's history. The window stays open and usable beside
  the help; the help's close button closes the help only.
- A topic window that was hidden is shown before an anchor is scrolled to, so a contents row with an anchor opened
  from Help Topics alone lands on its paragraph too.

**What stays in the windows.** Statuses, errors, questions and the warnings a player must read before an action stay
where they are. The windows whose text was looked at and kept, with the reason: File > File Manager (the chosen
folder's note is that folder's working information, one folder at a time), File > Restore... (what a restore replaces
and that the game reloads), File > Backup... (Petz 5's is a modal dialog, under which the help could not be used; the
Petz 4 note is a warning), Help > Report a Bug... (what the report holds, read before it is sent), Options > Voice
Commands... and the rehoming window (two lines each), and the pet editor itself (it replaces the page while the game is
paused, so the help is not there to open). Oddballz's own windows have no explanation past two lines, so none of them
has a Help button for a page; Oddballz's book of pages is in its Help's Contents
([Oddballz's Help](../../oddballz/page-and-dialogs.md#help)).

### How To Order... and Startup Screens...

**How To Order...** shows the original order page. OK closes it; its Help button opens the help window.
**Startup Screens...** walks the start-up pages with Next, Previous and Done: the Welcome page, then How To Order
when the Intro pages' How to Order button is shown (`intro.how_to_order`, hidden by default). The original's gift page
between them is left out (port change).
Both have the size grip ([resizing a
window](../../interface/page-and-windows.md#resizing-a-window-by-its-grip)): a page's row of buttons keeps its
distance from the bottom edge; How To Order's OK and Help, with text below them, keep their places.

The arms (`0x4e35` and `0x4e36`)
call `DoIntroExitDialogs(3, true, false)` and `(2, true, false)` (`419980`,
already ported in `native-application-intro-sequence.js`). Its `task`
driver yields each Intro page as a `{kind:'dialog'}` intent.

- Mode 3 shows the Intro module's page from its string 1004: 2000, "How To
  Order".
- Mode 2 takes the list in string base+6 (1013 with both species): 2006
  "Welcome to Petz 5", 2007 "Dogz 5 and Catz 5 are Great Gifts!" and 2000
  "How To Order". The port leaves out 2007, and 2000 while `intro.how_to_order`
  is hidden, before it marks the first and the last page.

After the last page the sequence asks for the list's next cell, -1 (template
0xffff). No module has that dialog, so DialogBoxParamA fails with -1 and the
sequence ends with the last page's answer, as `419980` does (`419c1d`,
`419c88`). The browser's dialog platform answers -1 for a template it does not
find, so no such page is shown.

By default Help shows Startup Screens... and not How To Order...: an unset
`PETZ_UI_HIDDEN` hides `menu.help.how_to_order` and `intro.how_to_order`
([runtime_config.py](../../../server/shared/runtime_config.py)). The desktop build hides Startup Screens... as
well (`menu.help.startup_screens` and `command.20022`, added for `desktopBuild` in
[ui-availability.js](../../../web/shared/ui-availability.js)), and its runtime configuration is those defaults
([prepare_desktop.py](../../../tools/shared/prepare_desktop.py)). Both items work when shown.

### About...

**About...** shows the original About dialog, captioned "About Petz 5
Reframed" (the `title:` line of `web/content/about.md`'s front matter;
blank or missing gives that default). It has two classic group boxes:
- **Petz Reframed** holds the port's `about.md` in a white scrolling box
  like the credits list below it (sunken edge, scroll bar, dialog font), 8
  rows tall. Its links (blue, underlined, with a hand pointer) open a new
  browser tab on a click, or on Enter when focused (Tab reaches them).
- **Petz 5 Original** frames the original credits list. Below it the original
  "Petz Web Site: www.petz.com", "Version:  5.00.00", the copyright line and
  OK keep their places.

On a small screen the whole window, its box included, is scaled down to fit
the game's area, as the other original dialogs are.
Its size grip makes it larger ([resizing a
window](../../interface/page-and-windows.md#resizing-a-window-by-its-grip)):
the credits list and the "Petz 5 Original" frame take the added height, the
web site, Version and copyright lines and OK keep their distance from the
bottom edge, and the "Petz Reframed" box stays as it is.
Holding Ctrl and Shift while it opens shows the build's version text instead
of "5.00.00", as in the original. Edit `about.md` and open About again to
see the change; no server restart is needed.

The command (`0x4e38`): `DoAboutDialog` (`40bef0`) refuses inside another
modal (Shell `+550`). Otherwise it raises `+550`, clears `6587ec`/`6587ed`,
raises the DlgGlobals countdown `+34` and opens dialog 129 with procedure
`40bf70` and parameter 0. `native-about-dialogs.js` ports both:

- `WM_INITDIALOG` adds strings `0x578`+n (1400 on) to list box `0x437` with
  `LB_ADDSTRING`. A missing string is skipped unless its id is a multiple of
  ten, which ends the list. The shipped strings give 143 rows, from "We thank
  all real pets everywhere..." to "This is dedicated, once again, to all you
  Petz fans!".
- It reads the template text of `0xa5` ("Version:  %s") and fills in
  `MakeVersionString` (`479250`) of `0x5000000`, "5.00.00". With Ctrl and
  Shift both held (`GetAsyncKeyState`, high bit) it shows Shell `+555`
  instead, the version text built at startup from Shell `+34`.
- `WM_PAINT` only selects and realizes the palette (`6626a8`). `WM_CLOSE` and
  OK (1) end the dialog through `CleanEndDialog` (`401ef0`) with 0. A click
  on a row sends `LBN_SELCHANGE`, which the procedure ignores.

Port addition: the deployment's About page (`web/content/about.md`) joins
dialog 129. It is read before each opening, while the opening task holds the
world still (`resolveDialog` in `browser-native-application.js`).
`templateOverride` replaces only the template's caption with the page's
front-matter `title:` (default "About Petz Reframed"). The dialog platform
(`browser-intro-dialog-platform.js` `banner`) places the "Petz Reframed"
group box (`createBrowserAboutBox` in `browser-help-content.js`: the page in a
108-pixel `nd-list nd-sunken nd-scroll` box lined up with list box `0x437`)
between the caption and the client area. The box is measured once in the page
before the frame is laid out, and the window's frame top grows by its height,
so the window rectangle is taller while the client rectangle, every control
and the procedure are unchanged; `40bf70` itself is not changed. A "Petz 5
Original" group frame, drawn above the client without taking pointer input,
encloses list box `0x437` in the client's margins (from 2 pixels above the
client to 4 below the list's 173-pixel whole-row height, 3 pixels in from each
side). The page's links have no `href`, so no default action needs
cancelling from a worker: a click or Enter calls `window.open(url, '_blank',
'noopener,noreferrer')`, and the platform passes Enter on a link to the link
(not to the default button) and lets Tab reach the links first.

### About Area...

**About Area...** shows the original "About Current Area" dialog: the
current scene's description, its menu icon and "Information about the
<scene> Area." It works in every scene the port can enter except the Editor.
Its size grip makes it larger: the description takes the added height, and
OK, the line beside it and the icon keep their distance from the bottom edge
(the icon is painted again at its Static's new place).

The command (`0x4e39`): `40c350` is the same opener for dialog 190 and
procedure `40c140` (frame `0x8274`: name `+0`, format `+74`, label `+174`,
text `+274`):

- `WM_INITDIALOG` copies the current Area's name (`66a820` `+32a`) and calls
  Area `+a0` with it, the text buffer and `0x7fff`. The result is not
  checked: the buffer goes to the read-only multi-line Edit `0x4bc` either way.
- With LoadInfo flag `0x20` (Area `+53c`) it cuts the last `strlen("Trn")`
  characters of the name without checking them and appends string `0x1eb5`,
  " Transition".
- It translates the name with Shell `47b0a0` and fills in the template text
  of `0x4bd`, "Information about the %s Area.".
- `WM_PAINT` loads the Area's menu icon with `Oberon::LoadAreaIcon`
  (`4ce6c0`, the Go To icon path) and draws it with `41a0a0` into the hidden
  static `0x4be`, centred and without fill. The bitmap is never deleted:
  the arm (`40c170..40c1c8`) calls `BeginPaint`, `4ce6c0`, `41a0a0` and
  `EndPaint`, and neither the procedure nor `41a0a0` (to its return at
  `41a38b`) refers to the `DeleteObject` import `5a70bc`, so every paint
  leaves one bitmap (25 by 25 at 24 bits, 1,900 bytes, for the Adoption
  Center) to the end of the process. The port deletes it once `41a0a0`
  returns (see
  [bug fixes](bugs/original/about-area-leaks-its-icon.md)).
- `WM_CLOSE` and OK end the dialog with 0.

Area `+a0` differs by class:

- **Area** (`4aee40`, `xor eax,eax; ret 0xc`): Area and its EXE subclasses
  (Screen Saver, Transitory, Fullscreen, Crib). It returns null.
- **`DownloadArea::LoadAreaAboutText`** (`4b09b0`): DownloadArea and every
  scene module except the Editor.
- **The Editor** uses its recovered body (`Editor.env` `10011ec0`). Ordinary
  Editor modes delegate to DownloadArea. Custom-scene mode 22 loads string
  `0x204f`, formats its author (`+cac`), then appends its description (`+ca8`).
  The original append count is unsigned `size - 5`, not remaining capacity.
  Tests cover the missing-label path, live description reload, temporary CString
  ownership and native failure cleanup. Public Editor entry remains incomplete.

`4b09b0` runs these steps:

1. It builds an XMemory on the Area's library (`+aec`) and reads the module's
   string `0x3ea`, the folder stem ("FamilyRoom"). It loads
   `\Art\Sprites\Area\<stem>\About_<stem>.txt` in text mode (`"rt"`), which is
   each module's `TXT/ABOUT_<STEM>` resource. The load result is not checked.
2. For each line (`XMemory::fgets`, `491590`) it calls `atoi` and
   `LoadStringA(Shell +518, id, cursor, 0x800)`, then appends CR LF. A missing
   string returns null at once, and the text so far stays in the buffer.
3. It cuts the last CR LF (`cursor[-2] = 0`), rewinds and unlocks.

The Adoption Center's file lists string 703; the Family Room's lists 733 to
735.

### Report a Bug...

**Report a Bug...** (port addition) opens a dialog over the running game
in the crash popup's look: the caption "Report a Bug" with its close box, a
line saying what the report holds besides the player's words, and three
boxes, **What happened? (required)**, **What did you expect to happen?
(optional)** and **Steps to make it happen again (optional)**, of at most
2,000, 1,000 and 2,000 characters. The report is taken as the dialog opens
and has the crash report's content, cleaned the same way (see
[the page around the game](../../interface/page-and-windows.md#the-page-around-the-game)): the game's state
and counters, the recent clicks and page actions, the runtime, the line of
browser capabilities, the user agent, device memory and viewport, and the
step of an interrupted start. It begins "Petz Reframed bug report", its
code starts with `BUG-`, a line says "Kind: bug report written by the
player; the game did not stop", and it names the room ("Room:") and the
player's clock with its offset from UTC ("Local time:"), which the game's
day and night follow. The answers follow under their headings, indented,
as typed, without control characters. **Report details** shows the text
exactly as it is copied, downloaded and sent. **Copy report**, **Download
report (.log)** (`petz-bug-BUG-….log`) and **Send report** first need an
answer to What happened? ("Please say what happened first."). Send report
appears only where the report server collects reports, as on the crash popup
(the server and whether to send at all are chosen in
[Online Options](options-windows.md#online-options), and another server is asked
for its settings as the dialog opens), and
nothing is sent before it is pressed; the dialog then says "Thank you. Your
bug report was received. Reference: …" with the server's name for the
stored report, which contains the `BUG-` code, and Cancel goes: nothing is left to cancel, and the close box closes
the dialog (no Close push button beside it).
Where collection and its attachment settings are on, two boxes, both
unticked, offer a picture of the game as it was when the dialog opened
(shown small beside the box) and the saved game data ZIP the crash popup
offers, with its size ("ZIP, 61 KB"; it is measured as the dialog opens,
and that ZIP is the one sent). With another report server both come once it
answers, and the picture is taken then. Without collection the dialog says "This
server does not take reports. You can copy or download the report
instead, and paste it where the people who run this site ask for bug reports."
With sending turned off in Online Options it says "Sending reports is turned off
in Options > Online Options. You can copy or download the report instead.", and
when another report server cannot be reached or takes no report from it, it says
so, as Online Options describes.
Cancel, the close box or Escape closes it, except while it sends.
Its size grip makes it larger: What happened? takes the added height, and the
dialog keeps its top-left corner where the grip leaves it.
The game keeps running under the dialog, and nothing done in the dialog
reaches it: keys typed into the boxes (Space, the arrows, letters) go to the
boxes only, as do clicks. On a phone the dialog has 16-pixel text and
44-pixel buttons, boxes and close box, stays inside the visible part of the
screen, and when the on-screen keyboard opens it shrinks above the keyboard
and scrolls the box being typed in into view. The row is in the running
game's Help menu only: before Run and after Exit the page's menu has File
alone. A deployment hides or disables it with `menu.help.report_a_bug` (or
`command.61312`); how reports are collected, named and limited is in
[deployment settings](../../setup/deployment-menus-and-routes.md#bug-reports), and the checks
in [testing](../../testing/crash-and-bug-reports.md#bug-reports-help--report-a-bug).
The dialog is both games' (`web/shared/browser-bug-report-dialog.js`): Oddballz has
the same row, with an introduction and a report of its own
([Oddballz: reports and Online Options](../../oddballz/page-and-dialogs.md#reports-and-online-options)).

### Licence...

**Licence...** opens a window inside the game area that looks like
**About...**: the same classic window, opening at About's size (438 by 429
pixels) and resized by its grip as About is (the white box takes what the grip
adds), captioned "Licence" with its close button, one group box titled by the
page's front matter ("Licence"), and `web/content/licence.md` in the same
white scrolling box as About's page (sunken edge, scroll bar, the dialog
font at 11 pixels on 13-pixel lines, bold headings, bulleted entries, and
blue underlined links that open a new browser tab on a click, or on Enter
when focused; Tab reaches them). Only that box scrolls. OK has the size,
place and default-button border of About's OK. The page lists the project
licence, added components, recording credits and links to their licence
notices. Edit `web/content/licence.md` and reopen the window to see the
change. Original game assets retain their separate rights; the project MIT
licence covers its own code. Required bundled notices remain separate from
this concise display page. With Mods enabled and packs installed, select a
pack under **Installed mod credits** to see its authors and licence. Select a
notice filename to read its full text from this browser's installed copy.
OK, the close button or Escape dismisses the window and restores focus. On a small screen (a page narrower than 1056
pixels; see [Small-screen game layout](touch-and-phone.md#small-screen-game-layout)) it keeps
this look, fitted to the game's area below the menu bar's row with 8-pixel
margins as About's window is, with 14-pixel text on 20-pixel lines and OK 44 pixels tall.

### Platform additions

What the Help rows needed from the browser's dialog platform:

- The browser dialog platform has ListBox controls (class `0x83`): unsorted,
  with `LB_ADDSTRING`. A click selects a row and, with `LBS_NOTIFY`, sends
  `LBN_SELCHANGE`.
- It also has multi-line Edit controls (`ES_MULTILINE`): a read-only text area
  with `ES_READONLY`, scrolling with `WS_VSCROLL`.
- A dialog joins the page only after `WM_INITDIALOG` returns, as Windows
  shows a `WS_VISIBLE` dialog only then. A `SetFocus` during
  `WM_INITDIALOG` takes effect when the dialog appears. In the worker runtime
  this also keeps a dialog from reaching the page with its template texts before its
  `WM_INITDIALOG` changes arrive (the Care Alert would otherwise show the
  unformatted count text, blank names and all nine cells).
- The dialog GDI layer's `drawBitmap` follows `41a0a0` without fill in
  mode 0. The control rectangle is inflated by −2 and the bitmap centred; a
  larger bitmap is cropped about its centre, and the copy is clipped to the
  bitmap. The Care Alert's portraits use the same path.
- Application UI bundle v6 adds dialogs 129 and 190. After a format change, `python -m tools.petz.assets extract`
  derives the packet's recipe anew and `python -m tools.petz.assets build` makes the bundle.
- **Classic presentation** (`browser-classic-dialog-style.js`). Dialogs follow
  their templates as Windows lays them out:
  - Base units are 6×13 for MS Sans Serif 8 (`MulDiv` rounding); other faces
    are measured.
  - The non-client area comes from the styles: a 3-pixel frame for
    `DS_MODALFRAME`, `WS_DLGFRAME` or `WS_THICKFRAME` (1 for a bare
    `WS_BORDER`), an 18-pixel caption plus its line for `WS_CAPTION`, and 2
    pixels for `WS_EX_CLIENTEDGE`. The close button exists only with
    `WS_SYSMENU`; templates 2000, 2006, 2007 and 177 have none.
  - `DS_CENTER` centres the dialog in the game viewport.
  - Controls with `WS_BORDER` take a client edge (`DS_3DLOOK`).
  - Statics honour `SS_CENTER`, `SS_RIGHT`, `SS_SIMPLE`,
    `SS_LEFTNOWORDWRAP`, the rect and frame styles, `SS_SUNKEN` and
    `SS_NOPREFIX`. `&` mnemonics are stripped from Buttons and Statics, also
    after `WM_SETTEXT`.
  - A ListBox without `LBS_NOINTEGRALHEIGHT` shrinks to whole rows.
  - `BM_SETSTYLE` moves the default-button border and does not make the
    text bold.
  - The client area follows the window after `MoveWindow`/`SetWindowPos`
    (176 and 177 fit themselves to their contents). Child `GetWindowRect` adds
    the real insets.

  Evidence for the colours: the Intro procedure (`419240`..`419972`) compares
  the message only with `0x0f`, `0x10`, `0x110` and `0x111` and returns 0
  otherwise. No ported dialog procedure (warning, General Options, About,
  About Area, adoption naming, pledge, Care Alert) answers
  `WM_CTLCOLOR*`. Every dialog therefore keeps `DefDlgProc`'s `COLOR_3DFACE`
  face and window text, and read-only edits use `WM_CTLCOLORSTATIC`'s face.
  The former white Intro page came from the browser's CSS `ButtonFace`, not
  from the game. The pledge procedure moves its window to 0x23b×0x1c6
  (571×454): its 561×444 client plus the 3-pixel frame and 2-pixel client
  edge, which agrees with these metrics.

  The page's Content-Security-Policy (`style-src 'self'`, `img-src 'self'
  blob:`) blocks `<style>` elements and `data:` images. The rules are therefore
  a constructed stylesheet adopted by the document, and the glyphs (close
  cross, check mark, radio dot, scroll arrows, message-box icons) are SVG
  `blob:` URLs. The message boxes (`browser-native-error-dialog.js`) share the
  style. Colours are fixed (Windows 2000 Windows Standard), because Chromium
  maps the deprecated CSS system colours to modern values. Text uses Microsoft
  Sans Serif 11 px with −0.25 px letter spacing: unspaced, it is wider than the
  raster MS Sans Serif, and texts such as "Turn All Warnings && Confirmations
  On" (119 units) would wrap. Glyph shapes are not Windows-verified.
- **Intro page overrides** (port addition). The platform takes
  `captionOverride({module,id,entry})` and `textOverride({module,id,entry})`.
  After `WM_INITDIALOG`, a returned caption replaces the window text and
  returned paragraphs replace the dialog's visible text Statics in reading
  order, shown literally. The application passes the title and paragraphs of
  `web/content/intro-page-<n>.md` (`uiConfiguration.introPages`, loaded by
  `browser-intro-pages.js`) for the Intro entry and pages 2006, 2007 and 2000.
  When a page has images, `drawNativeIntroBitmap41a390` draws them in place of
  the original bitmaps, and `templateOverride` applies the
  `intro.how_to_order` key to button 2000 (see
  [deployment settings](../../setup/deployment-settings.md#intro-pages-webcontentintro-page-nmd)).

**Captions.** The Help menu's captions are edited in `web/content/help-menu.json`, the Licence row included.
Authored captions and translated Options actions keep their ampersands. The in-game Help describes active-pet
autosave, manual saves and backup recovery.

### Tests

`tests/petz/test_native_help_menu.py` pins:

- `40bef0`, `40bf70`, `40c140`, `40c350`, `4b09b0` and `479250` (SHA-256 and
  key instructions), and `4aee40`;
- the exports, the imports and the five jump-table arms;
- Area `+a0` in the six EXE tables and in all 16 scene modules (the Editor's
  own body, ordinal 6958 in the others);
- the About Area paint's calls (no `DeleteObject`; no reference to that
  import anywhere in `40c140..40c350` or `41a0a0..41a38b`), the strings and
  the two templates.

`tests/petz/test_native_help_resources.py` pins the help files and the conversion.
`tests/petz/native-about-dialogs.test.mjs` covers the openers, the list rule, both
version texts, the paint, the icon each paint deletes once it is drawn (no
bitmap owned after a paint; a null icon neither drawn nor deleted), the About text, the transition name, a missing string and the Area dispatch. `tests/petz/native-application-menu-command.test.mjs`
covers the five arms, and `tests/petz/browser-windows-shell-help.test.mjs` the
`WinHelpA` hand-off. `tests/petz/browser-help-find.test.mjs` covers the word list and the Find search:
tokenizing, the indexed regions and link texts, untitled topics, rebuilding
for a reread port page, the full list with nothing typed, the words that
begin with the typed text, all typed words, picked words, and the converted
Petz 5.hlp when it is imported. `tests/petz/check_browser_native_help_menu.py` runs every item
on the production page (see [testing](../testing/options-and-windows.md#help-menu)).
`tests/shared/browser-help-viewer.test.mjs` covers what the viewer gained when both games came to share it (table
rows, picture hotspots, the popup window, `HELP_KEY`, Escape, Help Topics' grip and place, a picture that does not
rebuild reported once, the keyboard for a game whose help takes it), and `tests/shared/test_help_resources.py` that
Petz5.hlp's converted help gains none of the keys Oddballz's help needs.

The port's help pages and the Help buttons: `tests/petz/browser-help-content.test.mjs` covers the list
(`validateBrowserHelpPages`), the loader (its paths, no cache, a page or a list that cannot be read), the styles a page
takes from a help file laid out as Petz Door is (title band, empty paragraphs, heading, steps, bullets, note, fonts),
body text for a kind the file lacks, and the shipped pages: the list's order, a title on each, no file names or
developer words, and a page for each Help button. `tests/petz/browser-picker-help-i18n.test.mjs` covers the viewer's
`page` (the help above the asking window, the title band, the book and its Index entries, `<<`, `>>` and Back, a name
no page has, a shorter list on a later opening, a viewer without pages) and a superseded read of the pages. The panel
tests (`browser-breed-panel`, `browser-cheat-panel`, `browser-behavior-panel`, `browser-options-panels`) cover each
window's one line, its Help button, the row it shares and the page it names. On the production page,
`tests/petz/check_browser_classic_panels.py` measures every window with a Help button (Help on a row the window has,
no height added, no scroll bar, the classic button size and gaps; the Toy Case controls);
`tests/petz/check_browser_breed_tool.py` presses the Breed window's Help: the help shows the page's title in its title
band and its text from the top, above the window, which stays open; `tests/petz/check_browser_native_help_menu.py`
checks the book, `<<` and `>>`, the Index and Find for the pages, and that a port page's title band and note have
Petz Door's background, fonts, note colour and note paragraph; `tests/petz/check_browser_help_content.py` edits a page
and the list between openings.

## Petz Profile

Petz Profile and the Pick A Pet menu show automatic headshots against the window or menu background.
The original 24-bit picture stays in the pet file. Reframed stores a separate 1,080-byte
foreground mask for a 108 by 80 portrait when the renderer can identify its painted pixels.
The profile, adoption pledge and picker use that mask, including for navy fur at the outer edge.
The mask follows the picture through player backups and Rehome. Pictures imported without a mask,
and captures containing blended sprite attachments, treat every pixel matching the original navy
backdrop (RGB 0, 0, 128) as transparent. This includes enclosed gaps and any fur of that exact colour.
A bare .pet export carries the original picture alone.

At the native 108 × 80 size, the Profile painter decodes directly into the canvas image and removes the
backdrop there. This avoids two temporary RGBA buffers (69,120 bytes per paint) and a row-by-row copy.
A smaller control crops the image after background removal. The fallback checks each pixel’s
RGB value directly in the decoded image.
Native canvas cropping specifies the centered source rectangle at upload. Drawing a 128 × 128 headshot
in a 96 × 80 control saves a second 30,720-byte image and 80 temporary row views. The display copy
fixture compares the placement and all visible RGBA rows against an adapter given a separate crop.
Successive same-size native redraws can also re-use the display's current upload buffer, saving
another 65,536 bytes for the 128 × 128 source. The portrait is decoded from its current DIB on
every draw. Portraits over four MiB do not enter the upload pool.

Clicking the species icon on a Case slot button (Case region 8 or 9, Shell
request 14) opens the original Petz Profile (DoPetProfileDialog `415650`,
dialog 183, procedure `4140d0`). It shows the pet's picture, "<name> the
<breed>", the comment box and the Petz Info text: owner, breed, gender,
adoption or birth date, age word (Newborn, Infant, Kitten/Puppy, Adult),
Spayed/Neutered, a MatchStatus code (`413f70`: the pet's id digits mixed with
four random draws, so it changes on every opening), Pregnant (females only),
Happy Pet Certificate and the five mini-game results as wins / played. OK
stores the typed comment in the pet's PetzInfo (+5bbbc); the pet file keeps it
at the next save (Save Petz or a natural save). Cancel and the close button
discard it. Help opens the game's help. Spay/Neuter asks twice (dialogs 184
and 185) and then marks the pet; a pregnant or already spayed pet gets the
original error message.

The other buttons run their original code:

- **Pick A Pet** opens a menu of every adopted pet (picture, species icon,
  "<name> the <breed>"; popup `412e50`). Choosing one shows that pet's profile
  in the same dialog.
- **Family Tree** opens the generations menu (`413000`): "No Family History"
  (grayed) for a pet without known parents, otherwise "2 Generations" up to
  "8 Generations". A row opens the original Family Tree window (`413dc0`) above
  the profile: the pet on the left and its parents to the right (mother above,
  father below), each generation further right. Each pet has its picture in a
  pink (female) or light blue (male) box with its name, breed, birth or adoption
  date and owner; a parent that is not in your roster shows the original
  placeholder picture and the names stored in the pet file. The window opens at
  its saved position (500×500 by default), can be moved by its title bar
  (inside the game area; the window saves its new place on `WM_MOVE`, as in
  the original), resized from its corner, minimized and maximized, and
  scrolls with its scroll bars (3 pixels per arrow click). Pressing Family
  Tree again while it is open
  brings it forward. Closing it with × hides it; closing the profile (OK,
  Cancel, Return) or choosing Pick A Pet closes it. While it is open the
  profile's buttons keep working. As in the original, scrolling does not erase
  the newly exposed strip, so old pixels can remain there (not yet compared with
  the running original).
- **Rename** opens the original rename dialog (dialog 160) with the pet's name
  and owner. OK deletes the pet's old file and saves it under the new name
  (`40fc30`); the Case shows the new name when the profile closes.
- **Return** asks twice (dialogs 161 and 162) and then moves the pet's file to
  the browser's `Returned Petz` folder and removes the pet from the game
  (`40def0`). A pet waiting at the Petz door (in a Case slot) or out in a room
  cannot be returned: the original error says to put it away first. Use Pick A
  Pet to choose a pet that is not out. A newborn that still depends on its
  mother, or a mother with such a newborn, cannot be returned (nothing happens,
  as in the original).
- **Copy** saves a copy of the pet's file. A browser has no folder chooser for
  the game, so the copy is a browser download of the pet file's exact stored
  bytes under its own name; the original "Copy Operation Successful" message
  follows. (Port boundary: the original Save As dialog is not shown.)
- **Restore Original Colors** removes paint from a pet in the room (`40ce00`).
  It restores the original colors and fur textures and refreshes the profile picture.

A Petz II pet that still needs its gender confirmed first gets the original
confirmation (dialog 167, `4c5980`): Male, Female or Don't Know (a random
choice), then its profile opens.

A pet chosen in Pick A Pet, or taken out of the Case, that still needs its
gender confirmed gets the same confirmation first.

### The profile's commands in the port

Shell request 14 runs DoPetProfileDialog `415650` as a native task (dialog
183 / `4140d0`, `web/petz/native-petz-profile.js`) and then refreshes both Case slot
names from their LoadInfo rows (`4e5050`). Comments typed in the profile wait
in the CommentInfo vector `6590e8` (rows of CommentInfo and pet index) and are
copied into each pet's PetzInfo +5bbbc on OK; the dialog does not save.
Spay/Neuter is DoSpayPetDialog `40dbf0` with `40d7d0`/`40da10`; errors 0x3b and
0x3c go through `401220`/`401430`, which queue Shell request 6 instead while
DoWM_TIMER (`6587d0`) is active. The browser dialog platform sends EN_CHANGE
for user edits and keeps CRLF in multiline Edit text.

Application-owned WM_COMMAND IDs 28000 through 28999 also run
DoPetProfileDialog `415650`, using `command - 28000` as the roster index.
`web/petz/native-application-menu-command.js` preserves the caller's native frame
across the modal continuation and returns handled even when the profile's
existing roster or modal guard makes it a no-op. Original bytes at
`4046cd..404701` establish this branch. This owner is distinct from the profile
dialog's Family Tree generation menu, which reuses the numeric range with
different arguments. A public application menu producer for this range has
not been established.

The remaining profile commands, all in `web/petz/native-petz-profile.js`:

- Rename (`0x523`) is DoRenamePetDialog `40fc30`: name `658e10`, breed
  `659104` and owner `659424` (Shell +240 when empty) seed dialog 160 with the
  naming procedure `40ea70` (param 2 for a female); `658f24` lets the duplicate
  check skip this pet. OK writes the new name into LoadInfo +2, the owner text
  (+5bbb8), AncestryInfo name and adopter, and Shell +240. The original then
  deletes the old `%s\Adopted Petz\%s.pet` and calls SaveAnAdoptedPet
  `4d9d20` with the pet-folder monitor (`6597e4` +14/+15) held.
  The browser saves the new bytes and filename together, keeping the old file
  available until the replacement commits. If the write fails and the player
  declines to retry, the profile keeps its original name and owner. Shell
  +240 changes on a successful commit. When a new name exceeds 234
  Windows-1252 bytes, the browser keeps the naming dialog open and selects the
  name so the player can shorten it before any save begins.
- Restore Original Colors (`0x526`) is DoRestorePetColor `40ce00`
  (`web/petz/native-pet-color-restore.js`).
- Return (`0x4f4`) is `40def0`: nothing for a dependent newborn (+5bbb2) or a
  mother of one (+5bc10); dialogs 161 and 162 (procedure `40dda0`, "%s the %s");
  a pet in the scene sprite vector `66a85c` (a pet at the Petz door counts)
  gets error 0x49; then CreateDirectoryA `Returned Petz\`, MoveFileA, and on
  ERROR_ALREADY_EXISTS (0xb7) the numbered names `%s%d.pet` from 2 found with
  `fopen(...,"rb")`; any other failure is error 0x11 with the system text. On
  success the LoadInfo row is memmoved out, the PetzInfo reference vector is
  shortened or rebuilt at its capacity, SetNumAdoptedPetz runs, `4e4ff0`
  re-indexes both Case slots (a pet no longer in the roster takes the adopted
  count) and the profile closes with 0. The dependent-newborn erase inside
  `40def0` (`40e0a6`) is unreachable because +5bc10 is checked on entry and
  the world does not update while the dialogs are open; the port fails
  explicitly there.
- Copy (`0x524`) is DoCopyPetDialog `40d370`: GetSaveFileNameA ("Select Petz
  Destination", `<name>.pet` in the game folder, Flags 0x80e); the same file
  is error 0xd; a destination inside Adopted Petz first asks warning 0x34 and
  No stops; CopyFileA failure is error 0x12; success elsewhere is message
  0x37 with "Catz 5" or "Dogz 5". Browser boundary: GetSaveFileNameA becomes a
  `save-file` intent that the page answers with `C:\Downloads\<name>.pet`,
  and CopyFileA to that folder (`file-copy` intent, persistence
  `copyNativePetFileTask`) hands the exact stored bytes to the page as a
  download (`onFileDownload`, bridged from the worker).
- Pick A Pet (`0x4a2`) checks BM_GETSTATE, builds popup `412e50` (rows: LoadInfo
  id, "%s the %s", picture +1404, species icon `4d70a0`, item data 4 + runaway
  `4db3b0` + 2 for a female) and shows it through WinMenu::PFTrackPopupMenu
  `407cc0` at the button's right/top plus Shell +2bc/+2c0. A row (3000..3999)
  confirms a Petz II import if needed (dialog 167, owned by the profile,
  `414c1c`), then SendMessage(WM_INITDIALOG) and InvalidateRect re-show the
  dialog for that pet. WinMenu::EndMenu `407ee0` sends the row as its last
  action (SendMessageA, then `ret 4`; its callers return 0 at once), so the
  browser popup's final message (`sendFinalMessage`) reaches a dialog with an
  asynchronous procedure through the dialog platform's `sendFinalMessageA`,
  which runs it as one of the dialog's own commands: dialog 167 suspends the
  procedure and the profile stays busy until it returns.
  The adapter captures and restores the active command and releases its modal
  hold on both success and failure. The asynchronous menu regression covers
  both outcomes; actual MAIN and WORKER Profile selection also passes the
  [mobile Profile checks](../testing/mobile-layout.md#mobile-petz-profile).
- Family Tree (`0x4a3`) brings an open tree window forward, otherwise builds
  popup `413000` (min(AncestryInfo +2c, 8) rows, the first grayed and removed
  when there is more than one) and shows it with TrackPopupMenu. A generations
  row (28000..28999) runs `413dc0(658a94, dialog, row-27999)` and returns 0
  (`web/petz/native-petz-family-tree.js`). `413dc0` registers "Petz 5 Shell Window
  Class by PF.Magictree" (WndProc `4137b0`, WHITE_BRUSH), creates the top-level
  "Family Tree" window (0xff0000) on DlgGlobals "Family Tree Position" (+14,
  default 100,100,600,600) with lpParam generations<<16 | index, and runs
  GetMessageA until WM_QUIT, then UnregisterClassA, 659544 = 0 and
  SetInstData("Family Tree Position"). In the browser the loop is the window's
  pending WM_QUIT: `4137b0`'s PostQuitMessage (WM_CLOSE, WM_DESTROY, catch
  `413b4c`) ends it after the current dispatch. WM_CREATE measures string 1b5b
  over "Calc/The/Height/Now" (DT_CALCRECT|DT_CENTER, the DC's SYSTEM font):
  658adc = (height+0x14+0x5a)/2 (87), 658ae0 = min(row generations,
  AncestryInfo +2c), width gens*0xd1-0x15, height
  (1<<(gens-1))*658adc*2+0x78, bitmap 0x1fd. WM_SIZE sets both scroll bars
  (SIF_ALL|SIF_DISABLENOSCROLL) and centres the tree once; WM_H/VSCROLL move 3
  pixels per line, clamp, SetScrollPos and ScrollWindowEx(SW_INVALIDATE);
  WM_ERASEBKGND returns 0. WM_PAINT draws `4135b0` from (0x5e, height/2-0x28)
  under SetWindowOrgEx: a roster pet (LoadInfo +320 = AncestryInfo +1c) shows
  LoadInfo name, GetBreedText, date (+14 or +18) and owner; any other the
  AncestryInfo name, `4bb9b0` breed, date and adopter with bitmap 0x1fd.
  `413260` draws the picture (`407aa0`) and a width-2 PALETTERGB box (F0,9E,B7
  female, 82,CA,FF male) with DT_CENTER text; `413430` the black width-3
  connector. Original findings kept: WM_CLOSE hides the window without
  destroying it (the window and class stay registered); scroll repaints are not
  erased; a node with only one known parent would recurse into a null
  AncestryInfo (the port fails explicitly there; bred pets always have both).
  The browser uses the same family lookup with a separate display in
  [browser-family-tree.js](../../../web/petz/browser-family-tree.js). It uses
  the profile's classic controls, a 192-pixel row and 32 pixels of vertical
  padding. The selected name is highlighted. The display copy uses the
  portrait mask over the pink or blue backdrop. Initials stand in for missing
  portraits. Short rows in the overview omit details that remain available
  at actual size or by pointing at the pet. Click in the overview to centre
  that part of the tree at actual size. Drag or scroll to move around and
  choose Fit Tree to return. These controls leave saved ancestry untouched.
  The browser window platform hosts the window. The surface platform adds
  SetWindowOrgEx/GetWindowOrgEx, solid pens and axis-aligned LineTo with
  Windows-measured footprints; the font platform draws the SYSTEM_FONT default
  (converted with `native_font_resources.py --system`). PostMessageA to a modal
  dialog runs a WM_COMMAND as one of its commands, so TrackPopupMenu's row
  reaches the profile while its native task holds the save boundary (before,
  the row never arrived). Application UI bundle v15 adds bitmap 509.
- ImportConfirmDlgProc `4c5980` (dialog 167) runs from `415650` (owned by the
  main window), from a Pick A Pet row (owned by the profile) and from Case
  admission (LoadPetz, `4e397d`, owned by the main window). File > Import From's
  ImportAnyPetz `4c4ed0` (`4c3790`, `4c4160`, `4c46e0`) also calls it, as
  dialog 171 (see "Import From (ImportAnyPetz)"). Male ends 6,
  Female 7, Don't Know 6 or 7 from rand() ((r>>2)%100 > 49 is 7), none checked
  is error 0x3d. The result sets PetzInfo +5bbb0 (7 = female), clears LoadInfo
  +314 & 0xc00 and copies the sex to AncestryInfo +31.

The profile's WM_COMMAND task runs in the page through
`world.runNativeDialogPersistence`, so a dialog's own file writes, deletes,
moves, copies and the save retry dialog go through the same pet persistence
as Save pets. Escape in a popup menu closes only the menu (the browser
popup stops the key), so an owner dialog does not take it as Cancel. The
browser dialog platform answers BM_GETSTATE (BST_CHECKED, BST_FOCUS) and the
menu resources answer RemoveMenu.

The popup platform (`browser-native-popup-platform.js`) adds its Escape and
outside-click listeners to the document before it inserts the panel, for both
the `407cc0` custom popup (Pick A Pet) and TrackPopupMenu (Go To, the profile's
Family Tree). In the worker runtime the page dispatches events while the worker
is still laying out the inserted panel, which is hidden until then; the Go To
layout takes about 200 ms. The worker handles an Escape queued in that time as
soon as the popup is built, so one Escape closes the menu; without that it
reaches only the game client (`WM_KEYDOWN`) and the open menu needs a second
Escape. This matches the Windows menu loop, which also reads an Escape queued
before the menu appeared. See
[testing](../testing/interface-controls.md#popup-escape).

## Bugs

- [Restore Original Colors left painted fur looking different](bugs/port/restore-painted-coats.md) (port, fixed).
- [About Area leaks its icon bitmap on every paint](bugs/original/about-area-leaks-its-icon.md) (original game): Every paint of About Area leaks its icon bitmap.
- [Missing adoption dates showed January 1, 1970](bugs/port/missing-adoption-dates.md) (port, fixed). The profile uses the first local save when an adoption date is missing.
- [Report a Bug... showed no introduction](bugs/port/report-a-bug-showed-no-introduction.md) (port, fixed): The statement that adds it sat inside a comment.
