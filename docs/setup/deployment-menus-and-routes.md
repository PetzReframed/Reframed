# Deployment menus and routes

[Documentation](../README.md) | [Set-up and deployment](README.md) | [Deployment settings](deployment-settings.md)

Bug-report routing, editable Help and About pages, toolbar and menu restriction keys, voice commands, the Petz Update Feed, public link-preview addresses, the game chooser, cross-origin isolation headers and Docker environment settings. Core `.env` startup, crash-report, rehoming, mod and Intro-page settings are in [Deployment settings](deployment-settings.md).

## Bug reports

Help > Report a Bug... (port addition; [the dialog](../petz/interface/help-and-profile.md#help-menu))
makes a report with the crash report's content and the player's answers, and
sends it the crash report's way. There is no separate switch: Send report
appears only with `PETZ_CRASH_REPORTS_ENABLED=true` (on the report server the
player chose in Online Options, while sending is allowed there), the picture and saved-data
boxes only when `PETZ_CRASH_SCREENSHOT_ENABLED` and
`PETZ_CRASH_SAVED_DATA_ENABLED` are on as well, and the same POST
`/api/crash-reports` stores the report in `PETZ_CRASH_REPORTS_DIR` (see
[crash-report collection](deployment-settings.md#crash-report-collection)). The production server
(`deploy/server.py`) lets POST requests through only on that route and the
rehoming routes; bug reports have no route of their own.

The code and the first line name the kind, and the server requires them to
agree:

| Kind | First line | Code | Stored as |
| --- | --- | --- | --- |
| Crash | `Petz Reframed error report` (or the former `Petz5Reframed error report`) | `RF-` and 8 hex digits, from the error message and failure site | `<UTC time>-RF-XXXXXXXX-<24 hex digits>.log` |
| Bug | `Petz Reframed bug report` | `BUG-` and 8 hex digits, from the time the dialog opened, the game's update count and the browser | `<UTC time>-BUG-XXXXXXXX-<24 hex digits>.log` |
| Recovered error | `Petz Reframed recovered error report` | `ERR-` and 8 hex digits, from the error message and failure site, as a crash's | `<UTC time>-ERR-XXXXXXXX-<24 hex digits>.log` |

Oddballz's reports (port addition) are the same three kinds with the same codes and names. Their first line names
the game (`Oddballz Reframed error report`, `Oddballz Reframed bug report`, `Oddballz Reframed recovered error
report`), and the server also requires the line after the code to be `Game: Oddballz`. The report bot posts a report
from that third line on, so its post says the game; a report without the line is Petz 5's
(`server/shared/crash_reports.py` `ODDBALLZ_REPORT_TITLES`, `ODDBALLZ_REPORT_LINE`).

A report with attachments is a folder of that name holding its `.log` with the
`.png` and/or `.zip`. The name is also the reference the player is shown, so
`-BUG-` in a name or a reference marks a bug report (for example
`ls local/crash-reports/*-BUG-*`). The `.log` holds the report text followed by
the server's receipt and build lines, as for a crash.

Everything else is the crash report's: the size limits
(`PETZ_CRASH_REPORT_MAX_BYTES`, the attachment and request caps, and the
page's 30,000-byte cap on the text), the file and byte quotas, the duplicate
rule, and the allowances. Crash, bug and recovered error reports from one direct peer count
together against `PETZ_CRASH_REPORTS_PER_IP_10_MIN` (three in ten minutes by
default), and all reports against `PETZ_CRASH_REPORTS_PER_MINUTE`.

The player's three answers are kept as typed, up to 2,000, 1,000 and 2,000
characters, with line breaks as `\n` and without control characters or
text-direction overrides. Unlike the rest of the report they are not cleaned of
paths, addresses or words: the player wrote them and sees them before sending.
The report also names the room and the player's local clock time with its offset
from UTC ("Local time:"), which the game's day and night follow; a crash report
has neither. Choosing the saved-data box sends the same ZIP as the crash
report's, measured when the dialog opens.

`menu.help.report_a_bug` (or `command.61312`) in `PETZ_UI_HIDDEN` removes the
row; in `PETZ_UI_DISABLED` the row is shown greyed and does nothing.
`menu.help` restricts the whole Help menu. A deployment with its own
`help-menu.json` has the row only if it lists it
([editable Help and About](#editable-help-and-about)).

## Editable Help and About

These UTF-8 files in the code repository control the Help menu and the port's
own Help, About and Licence text:

| File | Purpose |
| --- | --- |
| `web/content/help-menu.json` | Menu rows, order, labels, actions and pages. |
| `web/content/help/contents.json` | The port's own pages of the Help window, by name, in the order of their "Petz Reframed" book: `{"version": 1, "pages": ["welcome", ...]}`. A name is lowercase letters and digits in words joined by single hyphens. |
| `web/content/help/<name>.md` | One page of the Help window each, one topic as the original help has: its first `# ` heading is its title. The Help buttons of the port's windows open their page by name, so a page a window names keeps its name ([the port's help pages](../petz/interface/help-and-profile.md#the-ports-help-pages)). |
| `web/content/about.md` | The port's box in the About Petz 5 dialog. |
| `web/content/licence.md` | Licence dialog with component credits and licence links. |

Reload the game page after editing the menu. The Help pages and their list
are reread every time the Help window opens, the other Markdown every time its
window opens: close and reopen Help, About or Licence. The server reads these
files on request; no server restart or asset reimport is needed. Deploy the
edited files with the web application.

The default menu retains the original Help actions and adds Report a Bug, About Host and Licence:

```json
{
  "version": 1,
  "items": [
    {"key": "help", "label": "Help...", "command": 20020, "nativeCommand": 20020},
    {"key": "report_a_bug", "label": "Report a Bug...", "command": 61312, "action": "bug-report"},
    {"separator": true},
    {"key": "how_to_order", "label": "How To Order...", "command": 20021, "nativeCommand": 20021},
    {"key": "startup_screens", "label": "Startup Screens...", "command": 20022, "nativeCommand": 20022},
    {"separator": true},
    {"key": "about_area", "label": "About Area...", "command": 20025, "nativeCommand": 20025},
    {"key": "about_host", "label": "About Host...", "command": 61310, "action": "about-host"},
    {"key": "about", "label": "About...", "command": 20024, "nativeCommand": 20024, "page": "about.md"},
    {"key": "licence", "label": "Licence...", "command": 61311, "action": "licence", "page": "licence.md"}
  ]
}
```

Each row requires a unique `key`, a nonempty `label` and a unique integer
`command`, and a `nativeCommand`, `url` or one of the reserved port actions below. Keys start with a
lowercase letter and contain only lowercase letters, digits and underscores.
Commands must be one of `20020`, `20021`, `20022`, `20024`, `20025`, or an
unused ID in `61300`–`61399`. A separator contains only `"separator": true`;
separators next to hidden rows collapse into one. Invalid configuration is
rejected at page startup; it does not silently fall back to a different menu.

- `nativeCommand` runs one of the five original actions: `20020` Help,
  `20021` How To Order, `20022` Startup Screens, `20024` About, and `20025`
  About Area. The row's `command` identifies the row; the native action is
  dispatched using `nativeCommand`.
- `page`, on a row whose action is `20020` or `20024`, names the Markdown
  file that joins that window: with `20020` one more topic of the help window,
  before the pages of `web/content/help/contents.json` in their book (the
  default menu names none), with `20024` the box above the About Petz 5
  contents. It is a lowercase basename such as `extra-guide.md`, with
  letters/digits separated by single hyphens, in `web/content` (served by the
  bounded `/content/<basename>.md` route). Paths, subdirectories and query
  strings are not accepted. Several rows may run the same action, but only one
  page can join each window. The pages join the help window however it opens:
  the Help buttons of General Options and the Intro pages open the same help
  window.
- `action: "about-host"` uses key `about_host` and command `61310`; it opens
  information about the current room host.
- `action: "licence"` uses key `licence`, command `61311` and a safe Markdown
  `page` basename. It opens a separate classic dialog inside the game viewport.
  Neither reserved action accepts a `url` or `nativeCommand`. The Licence
  page supports the same Markdown and optional `title:` front matter as About.
  Its default caption is "Licence".
- `action: "bug-report"` uses key `report_a_bug` and command `61312`; it opens
  the [bug report](#bug-reports) dialog. It accepts no `url`, `page` or
  `nativeCommand`. A menu without this row has no Report a Bug... row.
- `url` is an absolute HTTP or HTTPS URL without embedded credentials. It opens
  in a separate tab with `noopener` and `noreferrer`. A `url` row has no
  `nativeCommand` or `page`.

Earlier version 1 menus remain valid. A row with only a `page` (the former
separate Help and About panels, now removed) runs its own `command` as the
native action when that command is `20020` or `20024`, so the former default
`{"key": "help", "command": 20020, "page": "help.md"}` opens the help window
with `help.md` as one more topic (the file must then exist in `web/content`;
the port's own help has moved to `web/content/help/`), and the former `about` row opens About with
the `about.md` box. A page-only row with any other command is rejected with a
message naming the change; make it a `url`, or name the page on the Help or
About row. Former alias rows such as `original_help` (`61300`) and
`original_about` (`61301`) still work; delete them to get the original menu.

Markdown supports headings, paragraphs, flat ordered/unordered lists, fenced
code, inline code, bold, emphasis and links. A Help page's first top-level
heading (`# ...`) is its title: the topic's heading, Contents entry and Index
keyword. In the Help window a `## ` heading is drawn as the original topics'
part headings, a numbered list as their numbered steps, a bulleted list as
their bullet rows and a paragraph that starts with "Note:" as their notes.
The About page may start with front matter that sets the About
window's caption:

```markdown
---
title: About Petz Reframed
---
```

A blank or missing `title:` (or no front matter) gives "About Petz 5
Reframed". Front matter is never shown as text. The About page's own text
appears in a scrolling box under the group title "Petz Reframed"; a heading
there is a bold line. A link to an absolute HTTP/HTTPS
address opens a new browser tab; a link to another Markdown page shows its
text only. Raw HTML is shown as text; scripts, embedded images and other URLs
are not rendered. A page that cannot be loaded shows an error in its topic or
box without failing the game.

Deployment policy uses the stable JSON key, not the edited label:
`menu.help.<key>` and `command.<command>`. For example, renaming the `help`
row to "Playing the game..." keeps `menu.help.help` effective. The whole
`menu.help` restriction still applies. A row whose `command` differs from its
`nativeCommand` (an alias) also respects restrictions on the underlying native
command and original menu path: disabling `command.20020` disables every row
that runs Help.

## Toolbar and window controls

| Control | Key |
| --- | --- |
| All page toolbar actions | `toolbar` |
| Run (centred in the game area before the game starts) | `toolbar.start` |
| The Petz 5 import (File > File Manager' Petz folder, or File > Import From > Petz 5... where Local Files cannot be opened; former Import pet button) | `toolbar.import_pet` |
| Save Petz: the save icon at the right end of the game's menu bar (in phone mode the touch bar's button), and File > Save Petz where that icon cannot be used | `menu.file.save_petz`, `command.61402`; alias `toolbar.save_pets` |
| The save icon itself (port addition) | `menu.save_now`, and every key of Save Petz |
| File > Back up... | `menu.file.back_up`, `command.61400`; alias `toolbar.back_up` |
| Back up now: the download icon left of the save icon (in phone mode the touch bar's button; port addition) | `menu.back_up_now`, and every key of File > Back up... |
| File > Restore... | `menu.file.restore`, `command.61401`; alias `toolbar.restore` |
| Close game | `toolbar.close_game` |
| Loading indicator (the ring before the loading text; hidden only, the text stays) | `toolbar.loading_indicator` |
| Note about saved data on an iPhone or iPad (hidden only) | `notice.saved_data` |
| All game window controls | `window` |
| Minimize (no visible control) | `window.minimize` |
| Maximize / restore (no visible control) | `window.maximize` |
| Close (no visible control) | `window.close` |
| Restore button of a minimized game window (port addition; there is no taskbar) | `window.restore_minimized` |

The game window's caption strip is not shown (see
[The page around the game](../interface/page-and-windows.md#the-page-around-the-game)), so it has
no Minimize, Maximize or Close box and `window.minimize`, `window.maximize`
and `window.close` no longer correspond to a visible control. They stay valid
keys, so settings that list them still load. Each still refuses its system
command (minimize; maximize or restore; close) if one reaches the game
window, but nothing in the page sends one.

Hiding `window.restore_minimized` removes the button; disabling it shows the
button greyed out. Hiding the whole `window` group also hides it. The player
has no way to minimize the game window, so the button normally never appears.

Closing through the page toolbar and through File > Exit are independent
controls. To restrict both, include `toolbar.close_game` and
`command.20003`. Hiding or disabling Run prevents launch through the page.

`toolbar.loading_indicator` only takes `PETZ_UI_HIDDEN`: it hides the spinning
ring before the loading text and leaves the text. Disabling it has no effect,
because the ring is not a control. Hiding the whole `toolbar` also hides it.

`notice.saved_data` only takes `PETZ_UI_HIDDEN` too: it hides the one-time
note that tells a player on an iPhone or iPad, in a browser tab, that the
browser may delete saved Petz
([what it says](../interface/page-and-windows.md#the-page-around-the-game)). The game still asks the
browser to keep its data. `notice` alone hides it as well.

The menu bar's two icons ([what they do](../petz/interface/menus.md#download-and-save-icons))
have no commands of their own. The download icon (Back up now) makes File >
Back up...'s backup: its key `menu.back_up_now` and every key of File > Back
up... (`menu.file`, `menu.file.back_up`, `command.61400`, `toolbar.back_up`, and
with them `menu` and `toolbar`) restrict it together. The save icon runs Save
Petz: its key `menu.save_now` and every key of Save Petz (`menu.file`,
`menu.file.save_petz`, `command.61402`, `toolbar.save_pets`, `menu`, `toolbar`)
restrict it together. Hidden, an icon is not there, in the menu bar or the touch
bar, and the other one keeps the bar's end; disabled, it is shown greyed and a
press does nothing. `menu.back_up_now` alone leaves File > Back up... as it is.

The save icon takes the place of File > Save Petz, so the game's File menu shows
Save Petz only where that icon cannot be used, and there is always one way to
save: with `menu.save_now` hidden or disabled, File > Save Petz is in the menu
and works; with a key of Save Petz itself hidden there is neither the icon nor
the row, and with one disabled both are shown greyed.

The page no longer has an Import pet button. Importing a Petz 5 `.pet` file is the
port's File > Import From > Petz 5... import, which File > File Manager' Petz folder
runs (see [Native game menus](#native-game-menus)). `toolbar.import_pet` is kept as an
alias for that import, so existing settings keep working: listing it (or the
whole `toolbar`) in `PETZ_UI_HIDDEN` removes the item, and in
`PETZ_UI_DISABLED` keeps it visible but unavailable. The item's own keys do
the same. These controls do not affect the browser's own tabs
or window buttons.

## Native game menus

Use `menu` for all menus, or `menu.file`, `menu.options`, `menu.tools`,
`menu.scene`, `menu.web` and `menu.help` for individual top menus. A submenu key also covers
its children.
Every command can use either its label path or `command.<decimal ID>`.
Command IDs remain stable when the game changes a label at runtime.

The following inventory comes from the original Petz 5 main MENU resource.
Except for the file-backed Help menu's stable JSON keys, runtime-added items
use the same path convention: remove ampersands and the
keyboard shortcut suffix, lowercase the label, replace punctuation/whitespace
runs with underscores, and trim leading/trailing underscores. Rendered menu
buttons expose `data-ui-control` and command buttons expose `data-ui-command`
for inspecting a runtime-generated option.

| Original menu option | Path key | Command key |
| --- | --- | --- |
| File | `menu.file` | Container |
| File > Activate Screen Saver Now | `menu.file.activate_screen_saver_now` | `command.20001` |
| File > Import From | `menu.file.import_from` | Container |
| File > Import From > Dogz 1.0... | `menu.file.import_from.dogz_1_0` | `command.20036` |
| File > Import From > Catz 1.0... | `menu.file.import_from.catz_1_0` | `command.20037` |
| File > Import From > Petz II... | `menu.file.import_from.petz_ii` | `command.20038` |
| File > Import From > Petz 3... | `menu.file.import_from.petz_3` | `command.20039` |
| File > Select Skinz... | `menu.file.select_skinz` | `command.20114` |
| File > Exit | `menu.file.exit` | `command.20003` |
| Options | `menu.options` | Container |
| Options > General Options... | `menu.options.general_options` | `command.20010` |
| Options > General Options: Language | `menu.options.general_options.language` | — |
| Options > Keybind Options... | `menu.options.keybind_options` | `command.61206` |
| Petz Photo dialog: Toyz, Transparent, Gallery | `photo.toys`, `photo.transparent`, `photo.gallery` | — |
| Adoption Pledge dialog: Go to destination room drop-down | `adoption.destination` | Also respects `goto` and per-room `goto.*` keys. |
| Options > General Options: FPS / TPS overlay switch | `menu.options.general_options.fps_overlay` | — |
| Options > General Options > Gameplay > Widescreen playrooms | `menu.options.general_options.widescreen_playrooms` | — |
| General Options > Backup reminders | `menu.options.general_options.backup_reminders` | Hiding this control also suppresses the reminder popup. |
| General Options > Background room downloads | `menu.options.general_options.room_background_downloads`, `menu.options.general_options.download_remaining_rooms` | Preference and download button, respectively. |
| File > Import From > Auto Search | `menu.file.import_from.auto_search` | Includes the network-drive checkbox. Manual Search stays available. |
| Options > General Options: Use GPU drawing switch | `menu.options.general_options.gpu_drawing` | — |
| Options > General Options > Gameplay: Draw name tags on petz switch | `menu.options.general_options.name_tags` | — |
| Options > General Options: Skip the intro switch | `menu.options.general_options.skip_intro` | — |
| Options > General Options: voice command feedback switch | `menu.options.general_options.voice_feedback` | — |
| Options > Screen Saver Options... | `menu.options.screen_saver_options` | `command.20012` |
| Options > Cleanup | `menu.options.cleanup` | `command.20014` |
| Web | `menu.web` | Container |
| Web > Go To Petz Publisher | `menu.web.go_to_petz_publisher` | `command.20044` |
| Web > Go To Web Fun Pack | `menu.web.go_to_web_fun_pack` | `command.20047` |
| Web > Go To www.petz.com | `menu.web.go_to_www_petz_com` | `command.20048` |
| Help | `menu.help` | Container |
| Help > Help... | `menu.help.help` | `command.20020` |
| Help > How To Order... | `menu.help.how_to_order` | `command.20021` |
| Help > Startup Screens... | `menu.help.startup_screens` | `command.20022` |
| Help > About Area... | `menu.help.about_area` | `command.20025` |
| Help > About... | `menu.help.about` | `command.20024` |

The following port menu items use command IDs outside the original's range
and do not reach the native window procedure. Editable Help rows with such an
ID instead dispatch their `nativeCommand` or open their `url` (see
[editable Help and About](#editable-help-and-about)):

| Port menu option | Path key | Command key |
| --- | --- | --- |
| File > Import From > Petz 4... | `menu.file.import_from.petz_4` | `command.61101` |
| File > Import From > Petz 5... | `menu.file.import_from.petz_5` | `command.61100` (alias `toolbar.import_pet`) |
| File > File Manager... | `menu.file.local_files` | `command.61403` |
| File > Picture Gallery... | `menu.file.picture_gallery` | `command.61404` |
| Help > Report a Bug... (an editable Help row, `action: "bug-report"`; see [Bug reports](#bug-reports)) | `menu.help.report_a_bug` | `command.61312` |
| Download icon (Back up now) at the right end of the menu bar (see [Toolbar and window controls](#toolbar-and-window-controls)) | `menu.back_up_now` | none |
| Save icon right of it, at the bar's end (the same section) | `menu.save_now` | none |

File > File Manager... has the place of the original's File > Select Skinz... row,
because the Case's skin is chosen in its Skinz folder. The keys of both still
work:

- `menu.file.select_skinz` or `command.20114`, hidden: the Skinz folder of Local
  Files offers no skin choice (no check boxes). Disabled: the
  choice is shown and refused ("Choosing a skin is turned off for this game"), and
  the game itself refuses the command.
- `menu.file.local_files` or `command.61403`, hidden or disabled: the window cannot
  be opened, and the Welcome page's Files button is hidden or greyed the same way,
  so the File menu shows the original Select Skinz... row again, with
  the page's file picker, as the only way to choose a skin. Hide or disable
  Select Skinz as well to remove skin selection altogether. The File menu then
  shows File > Import From as well, which the Petz folder replaces otherwise.

Local Files' Petz folder runs File > Import From's imports, so the keys of that
submenu restrict them there too. A row's key (`menu.file.import_from.<row>`, or
`menu.file.import_from` for all of them) or its command key, hidden or disabled:
that game's files are refused when they are uploaded ("Importing Petz II pets is
turned off in this game."). `toolbar.import_pet` restricts the
Petz 5 import as one of its keys. A Petz 3 or Petz 4 pet file (one format) goes to
the Petz 3 row, or to the Petz 4 row where only that one is allowed. The folder's
**Delete**, which was Cheat Options' Delete pet... button, keeps that button's key,
`menu.options.cheat_options.delete_pet` (and so also follows `menu.options` and
`menu.options.cheat_options`, as every key follows its parents): hidden or
disabled, Delete is greyed on a pet and the Delete key says that pets cannot be
deleted in this game. Download needs no key of its own.

The table above lists both rows for that reason: a deployment sees one of them.

`local_files.switch` restricts the window's on/off check boxes (every folder but
Skinz: songs, palettes, cat and dog breeds, toys, clothes and playscenes; the pig's
and the bunny's box follows `menu.options.general_options.pigs_bunnies`). Hidden: the boxes are
not shown and nothing is switched off, whatever a player chose before (the stored
choice is kept and applies again when the key is no longer hidden). Disabled: the
boxes are shown, a change is refused ("Turning content off is not available in this
game"), and what was switched off before stays off. A playscene a player switched
off is treated as a hidden `goto.<label>` row; it adds to the rows the deployment
hides and never shows one of them.

| Port menu option | Path key | Command key |
| --- | --- | --- |
| Options > Sound Options | `menu.options.sound_options` | `command.61200` |
| Options > Sound Options: Mute when the game is in the background | `menu.options.sound_options.background_mute` | — |
| Options > Debug Options | `menu.options.debug_options` | `command.61201` |
| Tools > Toy Case | `menu.tools.toy_case` and the earlier `menu.options.cheat_options` | `command.61202` |
| Shared toy and pet actions | `menu.options.cheat_options.<action>` | (none) |
| General Options > Gameplay > Maximum Pets Out | `menu.options.general_options.max_pets` (also accepts `menu.options.cheat_options.max_pets`) | — |
| Options > Hosts Options... | `menu.options.hosts_options` | `command.61204` |
| Options > Hosts Options: Most hosts at once, Hosts visit even with many pets out | `menu.options.hosts_options.most_hosts`, `menu.options.hosts_options.many_pets` (earlier `menu.options.cheat_options.max_hosts`, `menu.options.cheat_options.hosts_many_pets`) | — |
| Options > Behavior Options... | `menu.options.behavior_options` | `command.61207` |
| Options > Behavior Options > Goals: Cats hunt and eat mice (Catz tab); Extra Options: Prevent neglect while put away, Prevent neglect while game is closed, Petz grow up while game is closed | `menu.options.behavior_options.cats_eat_mice`, `.neglect_put_away`, `.neglect_offline`, `.grow_while_away` (earlier `menu.options.general_options.<same name>`) | — |
| Options > Behavior Options > Catz > Goals: Cats eat fish from bowls | `menu.options.behavior_options.cats_eat_fish` | — |
| Options > Mutation Options... | `menu.options.mutation_options` | `command.61211` |
| Options > Hex Options... | `menu.options.hex_options` | `command.61214` |
| Options > Voice Commands Options... | `menu.options.voice_commands` | `command.61203` |
| Options > Mods... (only with `PETZ_MODS_ENABLED=true`) | `menu.options.mods` | `command.61205` |
| Options > General Options: Presentation FPS | `menu.options.frame_rate` | `command.61020`, `command.61040`, `command.61060` (20, 40, 60) |
| General Options > Gameplay > Game Speed | `menu.options.general_options.game_speed` | Legacy control key `menu.options.game_speed` |
| Game Speed slider > Pause | `menu.options.game_speed.pause` | `command.61300` |
| Game Speed slider > Normal | `menu.options.game_speed.normal` | `command.61301` |
| Game Speed slider > 2x | `menu.options.game_speed.2x` | `command.61302` |
| Game Speed slider > 3x | `menu.options.game_speed.3x` | `command.61303` |
| Options > Online Options... | `menu.options.online_options` | `command.61210` |
| Tools (a port menu after Options; see [the Tools menu](../petz/interface/tools-menu.md)) | `menu.tools` | Container |
| Tools > Breed... | `menu.tools.breed` (also `menu.options.cheat_options.love`, `menu.options.cheat_options.make_pregnant`) | `command.61208` |
| Tools > Pet Manager... | `menu.tools.pet_manager` | `command.61230` |
| Tools > Basic Petz Editor... (see [the pet editor](../petz/interface/pet-editor.md)) | `menu.tools.editor` | `command.61209` |
| Scene (a port menu after Tools; see [the Scene menu](../petz/interface/scene-menu.md)) | `menu.scene` | Container |
| Scene > Mouse Holes Closed | `menu.scene.mouse_holes_closed` | `command.61220` |
| Scene > Disable Ants | `menu.scene.disable_ants` | `command.61221` |
| Scene > Disable Cockroaches | `menu.scene.disable_cockroaches` | `command.61222` |
| Scene > Disable Leaking Faucet | `menu.scene.leaking_faucet` | `command.61223` |
| Scene > Disable Refrigerator Hum | `menu.scene.disable_refrigerator_hum` | `command.61231` |
| Scene > Disable Mosquito | `menu.scene.disable_mosquito` | `command.61224` |
| Scene > Disable Ship | `menu.scene.disable_ship` | `command.61225` |
| Scene > Disable Waves | `menu.scene.disable_waves` | `command.61226` |
| Scene > Disable Outdoor Noises | `menu.scene.disable_outdoor_noises` | `command.61232` |

For example, `PETZ_UI_HIDDEN=menu.options.general_options.game_speed` hides the slider, and the legacy `menu.options.game_speed` key also hides or disables the whole control. Individual legacy keys and command IDs restrict their matching stops. For example, `PETZ_UI_DISABLED=command.61303` prevents choosing 3×. Debug Options keeps its own Pause and Resume controls. Each game session starts at 1× (Normal).

Use `menu.tools.toy_case` to hide or disable only the Toy Case tool.
`menu.options.cheat_options.unlock_toys` controls the Toy Case inventory
controls. Append `.all` to restrict only **Always unlock all Toyz**, `.single`
for the toy selector and its Lock or Unlock button, `.lock_all` for **Lock All**
or `.defaults` for **Always keep default Toyz unlocked**. The former Cheat Options
key and command still restrict the other tools that used them.

Each action of the cheat service has its own key below `menu.options.cheat_options`:
`unlock_toys`, `satisfy_needs`, `heal_pet`, `set_age`,
`grow_up`, `set_need`, `set_personality`, `set_affinity`, `set_relationship`, `spay`, `reverse_spay`,
`award_certificate`, `revoke_certificate`, `set_mini_game`,
`finish_pregnancy`, `speed_up_pregnancy`, `love`, `make_pregnant`,
`retake_picture`, `retake_pictures`, `stop_pregnancy`, `swap_sex`, `reset_neglect`, `neglect_pet`,
`restore_pet`, `room_weather`, `room_time`, `host_call`, `host_send` and `room_item`. A hidden action is left out
of the panel. A disabled one stays disabled, and the game also refuses it.
The panel no longer shows weather or time controls. The `room_weather` key
also restricts the manual weather types in Scene > Weather Effects.
Use `menu.scene.weather_effects` or `menu.scene.day_night_effects` to
restrict the entire corresponding Scene submenu.
`love` and `make_pregnant` have no button in the panel: the cheat service still
takes the two actions and refuses one whose key is restricted, and the keys
restrict Tools > Breed... as described below.
`neglect_pet` controls **Neglect...** in File Manager. The player must confirm
before the pet runs away. `reset_neglect` controls **Reset Neglect** in Pet Manager.
`restore_pet` (also accepted as `restore_runaway`) controls **Move to Petz** in
**Petz > Runaway**. Restrictions on Cheat Options or `command.61202` also
apply to Neglect and runaway restoration. **Petz > Returned** keeps its
independent **Move to Petz** action. `delete_pet` controls permanent deletion
in File Manager.

[Tools > Breed... > Pregnancy](../petz/interface/tools-menu.md#pregnancy) uses
`menu.options.cheat_options.finish_pregnancy`, `menu.options.cheat_options.speed_up_pregnancy`
and `menu.options.cheat_options.stop_pregnancy`. Each key restricts the corresponding action.
The tab requires access to Breed and Cheat Options. Hiding all three actions or hiding or
disabling Cheat Options (`menu.options.cheat_options` or `command.61202`) removes the tab.
The Breed tab remains available if its own keys allow it.

In **Hosts Options**, **Call** and **Send Back** keep the existing `host_call` and
`host_send` keys under `menu.options.cheat_options`. Hiding either action also hides
its host list. Hiding both actions or disabling Cheat Options leaves the visit settings
available without the live controls.

Use `menu.scene.room_items` or `command.61229` to hide or disable
[Scene > Room Items...](../petz/interface/scene-menu.md#room-items).
Existing restrictions on `menu.options.cheat_options.room_item`,
`menu.options.cheat_options` and `command.61202` still apply to this row.
For example, `PETZ_UI_HIDDEN=menu.options.cheat_options.room_item` hides it.

`menu.tools` restricts the Tools menu. Hiding every tool hides the menu.
Pet Manager also honors the restrictions on Cheat Options (`menu.options.cheat_options`
and `command.61202`) and the existing keys of its individual actions. Basic Petz Editor... is also shown but unavailable
while File > Save Petz is hidden or disabled (`menu.file`, `menu.file.save_petz`,
`toolbar.save_pets`, `command.61402`): the editor opens on that save. See
[the pet editor](../petz/interface/pet-editor.md#deployment-keys).

`menu.scene` restricts the Scene menu and each row has its own key. The menu
shows settings where they have an effect. **Room Items...** also appears in rooms
with no items, where its window explains why **Bring** is unavailable. The menu is
greyed out in a room whose rows are all hidden. Mouse Holes Closed was a box of
General Options in the original. The General Options keys do not restrict its
row. See [the Scene menu](../petz/interface/scene-menu.md#deployment-keys).
`menu.options.cheat_options.love` and `menu.options.cheat_options.make_pregnant`,
the keys of the two Cheat Options buttons the Breed window replaced, restrict
Breed... too, in the hidden list or in the disabled list. Only the two exact
keys count: `menu.options.cheat_options` alone does not restrict the Tools
menu. See [the Tools menu and the Breed window](../petz/interface/tools-menu.md#deployment-keys).

Hosts Options' two visit settings have their own keys below
`menu.options.hosts_options`: `most_hosts` (Most hosts at once) and `many_pets`
(Hosts visit even with many pets out). Each hides or disables its own line; the
game then keeps the player's stored choice or the deployment's `PETZ_MAX_HOSTS`
and `PETZ_HOSTS_WITH_MANY_PETS`. The settings were in Cheat Options before, and
their earlier keys `menu.options.cheat_options.max_hosts` and
`menu.options.cheat_options.hosts_many_pets` are still accepted as these.
Restrictions on Cheat Options as a whole no longer reach them; hiding
`menu.options.hosts_options` (or `command.61204`) leaves out the whole panel.
Example: `PETZ_UI_DISABLED=menu.options.hosts_options.most_hosts`.

**Port limitation.** Desktop mode is not available in the browser port.
General Options shows Startup in Desktop Mode disabled, and the Go To
"Desktop" row (`command.11019`) is always disabled and does nothing if its
command arrives another way. A stored desktop start (from earlier data)
starts in the normal scene, and the stored value is left unchanged. This is
fixed in the port and is not a deployment setting (see
[Native page menus: Go To and Options](../petz/interface/menus.md#native-page-menus-go-to-and-options)).

Menu restrictions apply both to rendering and native command dispatch,
including keyboard accelerators and commands inside a restricted parent menu.
The native menu records and item indices remain intact for game logic.
Restrictions are reapplied when popups open and when toolbar state changes.
UI availability is a deployment presentation policy, not an access-control
boundary against a modified browser client.

## Voice commands

The Vosk engine, its model and the pronouncing dictionary are in Git. The
Moonshine engine is not (its 109 MB decoder exceeds GitHub's file limit);
fetch it into `resources/petz/voice/` at image build:

```sh
python -m tools.petz.fetch_voice_engine            # both engines
python -m tools.petz.fetch_voice_engine --engine vosk
python -m tools.petz.fetch_voice_engine --engine moonshine
```

For Vosk the script downloads `vosk-browser` 0.0.8 from the npm registry,
its `COPYING` (Apache-2.0) and `NOTICE` from the package's Git commit, and
`vosk-model-small-en-us-0.15.zip` (about 41 MB) from alphacephei.com. It
keeps only the package's Emscripten module, as `vosk-engine.mjs`, and the
14 model files the recognizer reads. For Moonshine it downloads
`@moonshine-ai/moonshine-wasm` 0.1.5, its LICENSE and the Base English
model (about 141 MB) from download.moonshine.ai. Every download, and the
extracted Vosk module, is checked against the SHA-256 pinned in
`server/petz/voice_engine.py`. Without these files the game runs normally and the
Voice Commands panel says that the speech engine is not installed on this
server; with one engine installed the panel offers only that one. The server
serves only the pinned files, under `/voice/`.

| Setting | Default | Meaning |
| --- | --- | --- |
| `PETZ_VOICE_ENGINE_DIR` | empty | The folder the server offers the Vosk files and the dictionary from. Empty: the checkout's `resources/petz/voice` (a server run from a checkout); the published image holds none of these files, so there it must be set. Docker Compose sets `/data/voice` (the `voice` folder of `PETZ_DATA_DIR`), which is filled by hand. A missing or incomplete folder is no error: Voice Commands says the engine is not installed. Read at startup; not sent to the game. |

Nothing under `/voice/` is requested before a player turns Voice Commands
on. The browser then downloads the Vosk files and the dictionary once,
checks each against the size and SHA-256 the server lists
(`server/petz/voice_engine_files.py`) and keeps them in its own store; a later
session downloads nothing, and File > File Manager deletes them
([File > File Manager](../interface/local-files.md#file--file-manager)). The server sends them
`no-store`, with prepared brotli or gzip when the folder holds the sidecars.
The Moonshine files are sent plain and `no-store` from the asset directory;
its loader keeps the model in Cache Storage itself. The folder's layout, the
commands that fill it, the sidecars and the sizes are in
[Voice files](docker.md#voice-files).

Either engine choice also downloads the CMU Pronouncing Dictionary
(`cmudict.dict` and its `LICENSE`, pinned by commit and SHA-256, from
raw.githubusercontent.com) and writes the matcher's sound table,
`resources/petz/voice/dictionary/cmudict-sounds.txt.gz` (about 0.6 MB). Without
it voice commands still work with the matcher's letter-to-sound rules.

`web/content/voice-aliases.json` lists aliases for heard words
(`"seat": "sit"`). With the dictionary installed, sound-alikes such as
"seat", "set" and "sat" for "sit" need no alias; aliases are a last
resort for words the sound comparison misses. Edit the file and
re-enable voice commands; no restart is needed.

Every response carries `Permissions-Policy: microphone=(self)`. The page's
Content-Security-Policy is `script-src 'self' 'wasm-unsafe-eval'`. This lets
the page and the game worker compile the WebAssembly pixel kernels
(`native-wasm-kernels.js`); it does not allow `eval` or the Function
constructor. The two voice worker scripts (`/shared/browser-voice-recognizer-worker.js`
and `/voice/engine/moonshine.mjs`) are sent `script-src 'self'
'wasm-unsafe-eval' 'unsafe-eval'`, because the engine's Emscripten bindings
also use the Function constructor. The Vosk engine runs inside
`/shared/browser-voice-recognizer-worker.js` and uses no further worker: that worker
runs the engine module from its checked, kept text with the Function
constructor, under this same policy, so no script is imported from `/voice/vosk/`. A proxy must
keep these headers. If a proxy
drops `'wasm-unsafe-eval'`, the game still runs on its JavaScript loops. The
microphone needs a secure context: `localhost` or HTTPS.

## Petz Update Feed

To list the Petz page in the [Petz Update Feed](https://fantazzled.com/directory/puf/pufinfo.html),
set `PETZ_PUBLIC_URL` to the site's public origin in `.env`. Copy the frame URL
from the directory's instructions into `PETZ_UPDATE_FEED_URL`, omitting the
question mark and all parameters. Set `PETZ_UPDATE_FEED_ENABLED` to `true`
when ready to send updates. The defaults are shown below.

```dotenv
PETZ_UPDATE_FEED_ENABLED=false
PETZ_UPDATE_FEED_URL=
```

Restart the server and visit the public Petz page in a browser that supports
[credentialless frames](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/IFrame_credentialless).
With the switch off the server
withholds both the endpoint and the frame permission, even when both URLs are
set. Leaving either URL empty also disables notifications. Desktop builds skip them.
The endpoint must be a public HTTPS frame URL without credentials, a query or a
fragment. The server shares it through `/api/runtime-config` and permits that
frame only on the Petz entry page.

The hidden frame uses the page's `og:url` and `og:title` for the listing.
The version combines the newest Welcome changelog date and its change count.
Appending a change on the same day advances the version. Correcting wording
alone leaves it unchanged. The directory receives the visitor's IP address
but no referrer or existing cookies. Local storage records the last attempted
notification to skip repeat visits. Blocking storage or the frame leaves the
game playable.

## Public address for the link preview

`PETZ_PUBLIC_URL` is the site's public origin, for example
`https://petz.example.com`. It is optional and server-only: it is not part of
`/api/runtime-config` and the game never receives it. It serves the
[link preview](assets-and-running.md#site-icon): the card a chat or social
application shows for a pasted link is made by a fetcher that reads the entry
page without running it, and many fetchers need the picture as a full address
and take `og:url` as the link's own address. The server cannot learn its public
address from a request: behind a proxy or CDN it is reached under an internal
name and scheme, and a `Host` header is the caller's to choose. No request
header is used for it.

| `PETZ_PUBLIC_URL` | Public pages (`/petz/`, `/games/`, `/oddballz/`, `/babyz/`, `/tools/petz-player/`, `/tools/image-maker/`, `/petz/diagnostics.html`) |
| --- | --- |
| unset or empty (default) | The page HTML as built, byte for byte: `og:image` is site-relative and there is no `og:url`. |
| `https://petz.example.com` | `<meta property="og:url" content="https://petz.example.com<route>">` is added before `og:image`, and site-relative `og:image` and `twitter:image` values become full addresses under `https://petz.example.com`. |

Accepted values are `http://` or `https://`, a host (an ASCII host name, an
international one in its `xn--` form, or an IPv4 address) and an optional port
from 1 to 65535. Upper case is lowered and one trailing slash is dropped. Any
other value stops the server at startup with `PETZ_PUBLIC_URL must be the
site's public address, http://host[:port] or https://host[:port], with no path,
user name, query or fragment`; the message does not repeat the value. That
covers a missing or other scheme, a user name or password, a query, a
fragment, an IPv6 literal, spaces, quotes and other characters, and a path. A
path prefix is refused because the game asks for `/petz/app.js`, `/api/...` and its
other files from the root of its host and cannot be served under a prefix.

Both servers (`python -m server.shared.server` and `python -m deploy.server`) put the
address into the page as they send it, HTML-escaped for the attribute in
addition to the validation above. No file is rewritten: `web/petz/index.html`, the
image's versioned release, its manifests and the offline gzip and brotli
representations stay as built, so the release and compression checks of a start
are the same and the read-only container needs no writable place for it. In
production the unset page is the prepared file with its prepared brotli or
gzip. With an address the page sent is no longer the bytes those were made
from, so the server answers with gzip made in memory once per content when the
request accepts gzip, else the plain page (about 1.7 KB, 0.6 KB as gzip; no
brotli for this one response). Its caching is unchanged: `Cache-Control: no-cache`, an ETag of the
body sent and `Vary: Accept-Encoding`, so a browser gets the changed page at its
next visit. Copies kept by a CDN or by a preview service are covered in
[Your Nginx proxy](docker.md#your-nginx-proxy).

`tests/petz/test_public_url.py` (in the hosted unit gate) covers the accepted and
refused values, the shipped page with and without an address, a value with
quotes and markup staying inside the attribute at both layers, the entry page of
the development server, of the production server with a versioned release and
its sidecars and of the production server with a plain web folder (unset: the
prepared representation; set: the page, gzip, validators, 304 and 406), that
serving it writes no file and leaves the release and compression checks
passing, and that an invalid value stops either server with the message
(`python -m unittest tests.petz.test_public_url`). Not verified: a real preview
fetcher (which tags each service requires) and a deployment behind a CDN.

## Game chooser

`PETZ_GAME_CHOOSER` decides whether the site offers a choice of games. It is
optional and `true` when unset. A value other than `true` or `false` (in any case) stops the server
at startup with `PETZ_GAME_CHOOSER must be true or false`.

Petz 5 opens at `/petz/` in either setting. Browser saves, settings and photos stay with the same site origin.

| Address | `false` | `true` (default) |
| --- | --- | --- |
| `/petz/` | Petz 5's page | Petz 5's page |
| `/` | 307 to `/petz/` | 307 to `/games/` |
| `/index.html`, `/petz` | 308 to `/petz/` with the original query | 308 to `/petz/` with the original query |
| `/games/` | 404 | The [chooser](../interface/page-and-windows.md#the-game-chooser): one tile per game |
| `/games/chooser.js`, `/games/chooser.css` | 404 | The chooser's script and style sheet |
| `/oddballz/` and the files under it | 404 | The page of [Oddballz](../oddballz/page-and-dialogs.md#the-chooser-and-the-oddballz-page), the second game |
| `/api/oddballz/bundle/manifest.json`, `/api/oddballz/bundle/<SHA-256>.bin` | 404 | The [Oddballz bundle](../oddballz/formats-and-bundle.md#the-bundle), where the server has one |
| `/api/runtime-config` | as before | the same answer with two more keys, `"gameChooser": true` and `"oddballzMaxCreatures"` (below) |
| `/babyz/` with [`BABYZ_ENABLED=true`](../babyz/assets.md#offer-the-house-in-the-game-chooser) (default) | 404 | The house packaged in the production image (or built locally in `build/resources/babyz/house`) |
| `/babyz/` with [`BABYZ_HOUSE_DIR`](../babyz/assets.md#offer-the-house-in-the-game-chooser) | 404 | The mounted stock house |
| every other address | as before | as before |

### Babyz in the chooser

`BABYZ_ENABLED` defaults to `true`, offering the seven-room game whenever the image (or local build)
contains the stock house. Set `BABYZ_ENABLED=false` to keep the card marked **Coming soon**, or when
mounting a separate house or private Nursery alongside an explicit `BABYZ_ENABLED` setting.
The server refuses an explicit `BABYZ_ENABLED=true` when the image lacks the stock house.

### Oddballz: creatures out at once

`ODDBALLZ_MAX_CREATURES` is the most Oddballz creatures that can be out of their eggs together: an integer from 1
to 80, 10 when unset. Oddballz has its own limit.
Any other value stops the server at startup with `ODDBALLZ_MAX_CREATURES must be an integer from 1 to 80`, whether
the chooser is on or off. The Oddballz page reads it from `/api/runtime-config` (`"oddballzMaxCreatures"`), which
names it only with the chooser on, and takes 10 when its server does not say. The page asks when its start button
is pressed and does not wait: the playpen is made, after the game's files have loaded, with the answer that has
come by then, and with 10 when the request failed or is still open.

- `1` is the original game's rule: a second egg is refused, with the original's own message, until the first
  creature is back in its egg, and the port's code for several creatures never runs.
- The original's lists of creatures and of eggs out hold five; the port's hold any number, and there are eggs
  enough for any number because an egg can be copied.
- **What a creature costs.** Every creature out is one more to update and draw in each player's browser, with two
  eye sprites of its own. Measured in Node on a test computer, without drawing, an update took about 0.43 ms with
  one creature out, 0.60 ms with two and 1.18 ms with five; the game has 30 ms for an update. `oddballz-units-play`
  prints the same figure for 10 and 20, and for 40 and 80 when asked. **Drawing, memory and phones were not
  measured**, and drawing is the larger part in a browser.
- **Sound.** All creatures share one sound device. It mixes seven sounds at once and refuses one more, as the
  original does, so with dozens out many voices simply do not start. While two or more creatures are out, a
  creature that stops its sound stops its own and nobody else's; a toy's or the shelf's stop still silences the
  whole device, as in the original.
- See [Several creatures out](../oddballz/several-creatures-out.md#several-creatures-out).

With the chooser off, both servers answer its routes and Oddballz's with `404`,
`{"error": "Not found"}` and `Cache-Control: no-store`.

On:

- **The chooser is at `/games/`.** Its Petz 5 tile leads to `/petz/` and carries the chooser's query.
  `/games/?runtime=main` leads to `/petz/?runtime=main`.
- **The game learns of it through `/api/runtime-config`**: the key
  `gameChooser` is `true` (absent when the setting is off, so that answer keeps
  its bytes). Its one use is the [Welcome page's Games
  button](../petz/interface/intro-pages.md), which opens `/games/`. Nothing else in
  Petz 5 links to the chooser.
- With [`PETZ_PUBLIC_URL`](#public-address-for-the-link-preview) the chooser's
  `og:url` names `<address>/games/`, the Petz page names `<address>/petz/` and
  the Oddballz page names `<address>/oddballz/`.
- `/games`, `/oddballz` and `/babyz` redirect to their slash-terminated routes when the chooser (and for Babyz, `BABYZ_ENABLED`) is on.
  `/petz5/` and `/petz/index.html` return 404.
- The chooser stays outside the versioned release (revalidated by ETag with
  `no-cache`, like the diagnostics page); the production image compiles Oddballz's
  page and worker into the versioned release alongside Petz 5
  ([Loading and refresh caching](docker.md#loading-and-refresh-caching)) and
  serves its status file `no-store`.
- **The Oddballz bundle** (the playpen's art, built by
  `python -m tools.oddballz.assets bundle --include-food` into
  `build/resources/oddballz/bundle/`) is packaged in the production image and
  served at `/api/oddballz/bundle/manifest.json` (revalidated by ETag with
  `no-cache` in production) and `/api/oddballz/bundle/<SHA-256>.bin`
  (`immutable`). Nothing else of the folder is served. A local checkout or
  Petz-only build without the folder answers both as 404, and the Oddballz page
  says the art is not on that server.

`tests/shared/test_game_chooser.py` covers the accepted and refused values, the
example file's line, and five server forms (the development server, the same
with a prepared runtime, the production server, the production server with a
prepared runtime, and the production server with a versioned release): off,
the chooser's and Oddballz's addresses are answered exactly as an address that
does not exist, with any request headers; on and off answer every other
address alike, `/` with its queries and request headers included, and the
configuration answer differs by the one key; on, the chooser is at `/games/`,
the public address names each page, every new file is served with the
isolation headers and its caching rule, and the bundle is sent by exact name
only (`python -m unittest tests.shared.test_game_chooser`; it reads `web/`
only). The comparison of every answer of both servers before and after is in
[Game chooser tests](../testing/game-chooser.md). Not verified by these unit
tests: a deployment behind an external proxy or CDN.

## Cross-origin isolation headers

Every server response carries:

```http
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

These headers make the page cross-origin isolated. Only an isolated page can
use `SharedArrayBuffer`, which the worker runtime (the default) needs.
The game worker reaches the page's DOM through that shared memory with
synchronous calls. A proxy or host that serves the game must keep both
headers. Without them the game falls back to the main thread, as does
`?runtime=main`, and runs with the main-thread stalls described in
[Simulation cadence and 60 FPS presentation](../petz/performance/presentation.md#simulation-cadence-and-60-fps-presentation).

The headers block only cross-origin subresources that do not opt in with CORP
or CORS. The game has none: it loads no CDN scripts, web fonts or external
images; cursor images are same-origin `blob:` URLs; and the sibling editor
repository is used only by Node tests and is never served. Ordinary navigation
links, such as the reference link on the pet viewer page, are unaffected. A future cross-origin resource needs a
`Cross-Origin-Resource-Policy` or CORS response from its host.

## Loading and validation

The server accepts blank lines, comments, optional `export`, and single- or
double-quoted values. It does not perform variable interpolation. Lines for
keys other than the settings above are ignored. Invalid
control-key syntax or boolean values prevent server startup; syntactically
valid menu paths must still match an actual menu label. A failed configuration
fetch prevents the browser from exposing the game controls.

Only the documented settings are exported through `/api/runtime-config`,
with caching disabled. Other environment variables are not exposed and `.env`
is not served as a static file.

## Verification

Configuration unit tests cover defaults, overrides, parsing, rejection of
invalid values, the public endpoint and private-file exclusion, and
`PETZ_ENV_FILE` (a named file is read, empty reads none, unset reads the `.env`
beside the code). UI tests cover
inherited restrictions, menu indices, popup reopening, native command and
accelerator dispatch, and toolbar failure states. The browser check exercises
the served entry, actual menu/window DOM and configuration fetch failure. The
application-entry check verifies the unrestricted defaults through import,
startup, save and runtime failure. For the Intro pages,
`tests/petz/browser-intro-pages.test.mjs` covers the page numbering, the front
matter, paragraph, line break and image line rules, the blank and missing
fallbacks, uncached loading, image failures, a JPEG XL image (a bare
codestream, the container format, the shipped Welcome logo with its transparent
pixels; a cut, oversized or unreadable file keeps the original picture), the
picture fit and the How to
Order key, and pins page 3 to the original order page. The configuration unit
tests check the `intro.how_to_order` key syntax and that the server serves the
page files and images (`.jxl` as `image/jxl`) uncached and refuses other image paths;
`deploy/test_server.py` checks that the production server lets the same image paths through.
`tests/petz/check_browser_intro_pages.py` reads edited, blank, missing and shipped
files, replaced and original pictures, and the hidden and disabled How to Order
button on the production page in both runtimes.
`tests/petz/check_browser_intro_next.py --runtime main|worker` covers the
`intro.next` key and the Discord link at real startup: with default settings
Next opens the gift page and only the Welcome page has the link, which opens
the invitation address in a new tab by click and by an emulated touch; with the
key disabled or hidden Next cannot be activated, Done is the default and
focused button, and Enter starts the game without the gift page. On an
emulated 390 by 844 phone it also checks the column layout of all three pages
(16-pixel text, 44-pixel buttons and link inside the panel, the picture inside
it, no startup line over the dialog). The
invitation address is answered locally in that check.

```powershell
python -m unittest tests.petz.test_runtime_config
node --test tests/petz/ui-availability.test.mjs
node --test tests/petz/browser-intro-pages.test.mjs
python tests/petz/check_browser_intro_pages.py        # Intro pages and How to Order, worker
python tests/petz/check_browser_intro_pages.py --runtime main
python -m tests.petz.check_ui_availability_browser
python -m tests.petz.check_browser_application_entry
```

## Docker settings

See [Docker deployment](docker.md) for the complete Compose setup and validation
limits. `PETZ_HTTP_PORT` selects the default loopback HTTP port mapped to app
port 8081. `PETZ_IMAGE` defaults to `ghcr.io/petzreframed/reframed:main`; set it
to a pinned image when needed. Compose is image-only and does not mount
`/app/assets`: prepared runtime assets are baked into the image. To use a local
build, export the `runtime_assets` context and build with `docker buildx build`
as shown in [Optional local image build](docker.md#optional-local-image-build),
then set `PETZ_IMAGE=petz5reframed:local` and start without pulling or building.
HTTPS and certificates belong to your external Nginx deployment. Compose keeps
the server's data and logs in two host folders, mounted into the container:
`PETZ_DATA_DIR` (default `./data`) at `/data`, which holds private reports
(`/data/reports`), shared pets (`/data/rehoming`) and the engine release cache
(`/data/engine-releases`), and `PETZ_LOGS_DIR` (default `./logs`) at
`/var/log/petz`, which holds `server.log`. Both must exist before the container
starts and be writable by UID/GID 10001. Deployments that used the named
volumes of earlier versions copy them over once; see the [folder setup and
migration guidance](docker.md#data-and-log-folders).

`PETZ_LOG_DIR` selects server file logging; Compose sets `/var/log/petz`, while
an empty value in a bare Python deployment disables file logs without disabling
console output. `PETZ_LOG_MAX_BYTES` defaults to 5,242,880 (range 65,536–104,857,600)
and `PETZ_LOG_BACKUP_COUNT` defaults to 5 (range 1–20). The console shows
startup lines, warnings, errors and request lines with status 400 or above except
404; successful requests and 404s go only to the file log. `PETZ_LOG_CONSOLE_REQUESTS`
(`true` or `false`, default `false`) also prints those lines on the console
for debugging. Without a `PETZ_LOG_DIR`, a bare `python -m deploy.server`
therefore shows successful or 404 request lines only when this setting is `true`;
`python -m server.shared.server` keeps its own development console logging. These
server logs are separate from optional uploaded crash reports and Docker's console log rotation.
Prepared assets remain read-only; an original installation directory is not a
substitute for the imported bundle.

Optional
`PETZ_TRUSTED_PROXY_HOST` must identify the actual trusted proxy peer IP/hostname;
leave it unset to use the connecting peer. It is not public browser configuration.
The proxy must overwrite `X-Petz-Client-IP` when trusted forwarding is enabled.
