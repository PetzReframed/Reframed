# Deployment settings

[Documentation](../README.md) | [Set-up and deployment](README.md)

Copy `.env.example` to `.env` in the repository root. After editing it, restart the local server or recreate the Compose container with `docker compose up -d`, then reload the game page. Values in the process environment take precedence, even when empty.

For menu and button names, see [Toolbar and window controls](deployment-menus-and-routes.md#toolbar-and-window-controls) and [Native game menus](deployment-menus-and-routes.md#native-game-menus). For container paths, permissions and proxy setup, see [Docker deployment](docker.md).

The process environment variable `PETZ_ENV_FILE` names another settings file to
read in place of that `.env`; set to an empty value, no file is read and only
the process environment and the defaults apply. It is read from the process
environment only, never from a settings file. The project's Python tests set it
to empty by themselves (the `tests` package, and each `deploy/test_*.py` that
starts a server), so a developer's private `.env` never changes a test's
result; a test that needs a settings file names its own.

## Crash-report collection

The crash popup appears over the stopped game and always supports Copy error
report and Download report (.log). Closing it leaves a View error report action;
it does not resume the failed game.
To also offer manual Send report, set `PETZ_CRASH_REPORTS_ENABLED=true` in `.env`,
restart the server and reload the game page. Opening an error panel sends nothing.
Successful sends show a server reference and disable another send of that report.
Failed sends require an explicit retry; Copy and Download remain available.
Screenshot and saved-data ZIP attachments are separately selectable and start
unchecked. Both choices appear only when `PETZ_CRASH_REPORTS_ENABLED=true` and
their individual attachment flags are enabled. Restart the server and reload
the page after changing these settings; reporting remains disabled by default. Selecting them sends nothing until Send report is pressed. Oversized
or unavailable attachments produce an error; uncheck them to send text alone.
Players choose in Options > Online Options whether Send report is offered and which server takes their reports, in
Petz 5 and Oddballz. In a browser that is this server unless they name another, and the installed desktop game sends to the
public site ([Online Options](../petz/interface/options-windows.md#online-options),
[Oddballz's](../oddballz/page-and-dialogs.md#reports-and-online-options)).

| Setting | Default | Meaning |
| --- | --- | --- |
| `PETZ_CRASH_REPORTS_ENABLED` | `false` | Enable the upload endpoint and Send report button. |
| `PETZ_CRASH_REPORTS_DIR` | `local/crash-reports` | Private directory for reports and attachment bundles; relative paths resolve against the code checkout. |
| `PETZ_CRASH_REPORT_MAX_BYTES` | `65536` | Maximum decoded UTF-8 report text in bytes; allowed range 8192–262144. |
| `PETZ_CRASH_SCREENSHOT_ENABLED` | `true` | Offer and accept screenshot attachments when reporting is enabled. |
| `PETZ_CRASH_SCREENSHOT_MAX_BYTES` | `2097152` | Maximum PNG bytes (2 MiB); allowed range 1024–8388608. |
| `PETZ_CRASH_SAVED_DATA_ENABLED` | `true` | Offer and accept saved-game ZIP attachments when reporting is enabled. |
| `PETZ_CRASH_SAVED_DATA_MAX_BYTES` | `8388608` | Maximum ZIP bytes (8 MiB); allowed range 1024–33554432. |
| `PETZ_CRASH_REPORT_MAX_FILES` | `256` | Maximum stored files; allowed range 1–10000. |
| `PETZ_CRASH_REPORT_MAX_TOTAL_BYTES` | `16777216` | Total stored log and attachment bytes (16 MiB); allowed range 8192–1073741824. |
| `PETZ_CRASH_REPORTS_PER_IP_10_MIN` | `3` | Accepted upload attempts per direct peer in ten minutes; allowed range 1–20. Invalid admitted attempts also count. |
| `PETZ_CRASH_REPORTS_PER_MINUTE` | `20` | Global upload attempts per minute, per server process; allowed range 1–120. |
| `PETZ_CRASH_REPORTS_ALLOWED_ORIGINS` | empty | Game page origins of other sites whose players may send their reports here (Online Options' report server), separated by commas, each an exact HTTP(S) origin with an optional port, as for `PETZ_REHOMING_ALLOWED_ORIGINS`. An empty list keeps browser reports same-origin. The installed desktop game needs no entry. |

The server creates the directory on the first accepted report. It rejects paths
inside served web, asset or content-image directories. Names contain a UTC
timestamp, error code and random identifier; the client cannot choose paths or
overwrite existing reports. There is no report download endpoint. Keep this
directory outside any reverse proxy's static roots and mount it as a private,
persistent volume in Docker. Do not commit collected reports.
Text-only submissions retain a generated `.log` file. Attachment submissions
publish a generated directory atomically, containing matching `.log`, `.png`
and/or `.zip` filenames. The server does not extract ZIPs or serve attachments.
Help > Report a Bug... sends bug reports through the same endpoint, settings
and limits; their names carry a `BUG-` code (see [Bug reports](deployment-menus-and-routes.md#bug-reports)).
So does the calm window that opens for an error the game recovers from; its
reports carry an `ERR-` code (see the table in [Bug reports](deployment-menus-and-routes.md#bug-reports) and
[the page and its windows](../interface/page-and-windows.md)).

File and byte quotas include existing files and are checked under a directory
lock shared by server processes. At capacity, uploads stop with HTTP 507; the
server does not delete older evidence. Archive or remove reports administratively
before accepting more. Every log, PNG and ZIP counts as a file; interrupted
staging leftovers also consume quota. Identical report text and attachment
bytes within ten minutes reuse their receipt in the same process. The small
directory lock file is excluded from quotas.

**When a report is refused.** The status of the `POST /api/crash-reports` line in
the server log tells the kind:

| Status | Meaning |
| --- | --- |
| 404 | Reporting is disabled: this server process did not start with `PETZ_CRASH_REPORTS_ENABLED=true`. |
| 403 | The request did not come from the game page (`Origin` and `Host` differ and `Origin` is not listed in `PETZ_CRASH_REPORTS_ALLOWED_ORIGINS`; behind a proxy, preserve the incoming Host header). |
| 429 | The sender's allowance (`PETZ_CRASH_REPORTS_PER_IP_10_MIN`) or the server's (`PETZ_CRASH_REPORTS_PER_MINUTE`) is used up. Every attempt the server takes in counts, also one it then refuses with 400, 413, 503 or 507: three attempts refused for a storage fault use up the default allowance, and the next gets 429 for ten minutes. |
| 503 | The report could not be stored: the directory cannot be created or written by the server's user, its name is taken by something that is not a directory, or it holds an entry the server did not make (any folder that is not a report's, any entry in a report's folder that is not a file). Two reports are taken in at a time and other processes share the directory lock, so a busy moment answers 503 as well. |
| 507 | The file or byte quota is reached. |

For a report the directory refused, the server writes one warning that names the
directory and the reason, and never the report's content or the sender's address:
`WARNING Crash report not stored in <directory>: <reason>`, the reason being the
system's error text (`Permission denied`, `Read-only file system`), `not a directory`,
or `unexpected entry '<name>'`. The answer to the browser stays the same and still
names neither. A start with reporting enabled writes
`WARNING Crash report folder <directory>: <reason>` once when the directory does not
exist, is not a directory, or may not be written by the server's user. The start
goes on: a missing directory is still made by the first report when its parent
allows that, and nothing is created or changed by the check. A busy 503 and the
other statuses write no warning. For Compose see
[Docker's note](docker.md#a-report-gets-http-503).

The endpoint accepts only UTF-8 JSON from the game page (same origin, or a listed
origin, below) with a declared bounded length and the generated report schema. An optional UTF-8 BOM is accepted; UTF-16/32
transport is rejected. Before JSON decoding, a structural scan permits at most
two objects, depth two and five field separators, and no arrays. Quoted text,
escaped keys, Unicode and base64 strings are unaffected. The existing decoder
and schema checks still validate syntax, decoded duplicate keys and field types.
This bounds container allocation before rejecting malformed envelopes; it does
not reduce valid report or attachment byte limits. Compressed and chunked
uploads are rejected. It
allows two concurrent report readers/writers, uses absolute header/body deadlines,
and bounds recent peer and duplicate tracking. The HTTP server caps active request
workers at 64. These bounds limit resource use; they are not protection against
all network-level denial of service. Public deployments still need a TLS reverse
proxy with connection and request limits. Preserve the incoming Host header.
Forwarded client-IP headers are deliberately ignored: behind a proxy all clients
may share the proxy's peer allowance. Multiple processes share disk quotas but
have separate rate counters; enforce aggregate limits at the proxy.

**Reports from a game elsewhere.** A game whose player chose this server in Online Options, the installed desktop game
or a page of another site, first asks for its settings. `GET /api/crash-reports` answers the runtime configuration's
`crashReports` block (the switches, the size limits and this server's build identifier), 404 while reporting is off and
400 with a query, never cached. The production server answers it too. The desktop game's local forwarder
(`desktop/src/reports.rs`) makes both requests for the page. The report carries this server's own origin as `Origin`
and no `Sec-Fetch-Site`, as the Rehome forwarder's requests do, so a desktop report passes the same-origin check with no
setting. It comes from the player's address and counts against the same allowances. A page of another origin is
accepted only when `PETZ_CRASH_REPORTS_ALLOWED_ORIGINS` lists it. Its settings request and its report then get
`Access-Control-Allow-Origin` with that origin (refusals too, so the page can say why), the preflight of the report
allows `POST` with `Content-Type` alone, and a request carrying `Cookie` or `Authorization` gets no such answer. All the
bounds, the allowances and the quotas above apply unchanged. A report keeps the build that made it in its `Build:` line
(a desktop release or another deployment has its own). The stored file adds `Server build:` as for any report, and
nothing compares the two, so the stored format is unchanged.

Reports contain sanitized errors/stacks, a content-derived build identifier,
phase/loading stage, browser capabilities, presentation settings, last known
scene/tick and numeric runtime counters. Up to 24 recent numeric click coordinates,
command IDs and selected action types help reconstruct the failure. The report
builder does not read entered text, pet-file contents, browser saves, environment
variables or credential stores. Known credential patterns, private paths, URL
queries and pet-file details are filtered. A scene is named only when it is one
of the game's own sixteen, by the game's name for it (its Area file without
`.env`: `Nursery`, `AsianTemple`, `Editor` for the Playscene Editor); a
player's playscene or a mod's scene is written `[custom scene]`.
The same report text is displayed, copied,
downloaded and sent, capped at 30,000 UTF-8 bytes. Free-form errors should still be
reviewed before sharing collected logs publicly. A crash report's first line is
`Petz Reframed error report`. The server also accepts the first line used before
the display name changed, `Petz5Reframed error report`, so a page still running the
earlier code is not refused after a deploy.

Opted-in attachments are separate from the sanitized text. Screenshots contain
the frozen game canvas without the report popup, scaled down when necessary.
ZIPs use the existing player-backup format and contain already committed pets,
playscenes, photos and uploaded files, and the game's own `localStorage` keys
(settings, room contents and Case toys). They may contain names and private game
data. Preparing one does not run a native save after the crash and cannot
recover unsaved state. It does not enumerate unrelated browser storage.

The request cap is calculated separately from the text and enabled attachment
caps, allowing bounded JSON escaping and base64 overhead. PNG signatures,
chunk checksums and dimensions are checked without inflating pixels. ZIP
directory/header metadata is bounded to 2,048 entries and 64 MiB declared
expanded contents; encrypted, ZIP64 and traversal entries are rejected.
These checks do not decompress or establish the validity of every compressed
payload. Uploads omit cookies and the page referrer, time out
after 15 seconds, and never retry automatically. Server responses expose neither
the storage directory nor internal filesystem errors. The runtime configuration
exposes enablement, attachment switches and size limits, and the build identifier.
`GET /api/crash-reports` gives the same for a game elsewhere.

Set `PETZ_TEST_CRASH=true` to show **Options → Debug Options → Test crash report**. It is off by default. After confirmation, the game pauses and opens the same report window used for runtime errors. The button also respects `menu.options.debug_options.test_crash` in `PETZ_UI_HIDDEN` and `PETZ_UI_DISABLED`.

The storage design follows [OWASP's file-upload guidance](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)
on generated names, bounded sizes and storage outside served directories.
Python's [HTTP server documentation](https://docs.python.org/3/library/http.server.html)
describes the base development server's deployment limits. Tests and their scope
are recorded in [Testing](../testing/crash-and-bug-reports.md#crash-report-storage-and-upload).

## Game controls and player defaults

Petz’s **Web** menu opens Reframed, GitHub and Discord in a new browser tab or, in the installed desktop game, the system browser. Oddballz’s menu bar has the same Web menu, which takes no deployment keys: `menu.web` does not hide it ([the Oddballz menu bar](../oddballz/page-and-dialogs.md#the-chooser-and-the-oddballz-page)). The Carrying Case’s **Go To** menu keeps **www.petz.com** and **Petz Publisher** disabled in both builds. Deployments can still hide those rows using `goto.www_petz_com` and `goto.petz_publisher`.

```dotenv
PETZ_UI_HIDDEN=menu.web,toolbar.import_pet
PETZ_UI_DISABLED=menu.options,command.20003
PETZ_SKIP_PREGAME=true
PETZ_FRAME_INTERPOLATION=translation
```

| Setting | Default | Meaning |
| --- | --- | --- |
| `PETZ_UI_HIDDEN` | `menu.help.how_to_order,intro.how_to_order` | Comma-separated controls to hide. Add keys to the existing list to keep How to Order hidden. |
| `PETZ_UI_DISABLED` | Empty | Comma-separated controls to keep visible but prevent from activating. |
| `PETZ_SKIP_PREGAME` | `false` | Testing aid. Start the game when the page loads and answer the opening Intro pages automatically. |
| `PETZ_INTRO_ALWAYS` | `false` | Testing aid. Show the opening Intro pages at every start, not only on the first run (the original shows them while its First Time Run setting is on, which the first save of the settings turns off). Only the Intro pages: the rest of a first run, such as starting in the Adoption Center, does not happen. `PETZ_SKIP_PREGAME=true` still answers them. A player who ticked General Options > Skip the intro (port addition, `menu.options.general_options.skip_intro`) sees none, on a first run too ([Options windows](../petz/interface/options-windows.md)). |
| `PETZ_FPS` | `20` | Default presented frame rate: `20` (Original: each update shown as is), `40` (one in-between frame per update) or `60` (two). The game always updates 20 times a second. Players can change it in Options > General Options > Presentation FPS; their choice is kept per browser and takes precedence. |
| `PETZ_FRAME_INTERPOLATION` | `pose` | In-between frames between the game's 20 updates per second; presentation only. `pose` lets moving pets also change pose smoothly when updates leave enough time, `translation` slides moving actors while poses change once per update, and `off` shows each update as published. Applies to the worker runtime. |
| `PETZ_MAX_PETS` | `50` (or the cap if lower) | Most pets out at once by default, an integer from 2 to `PETZ_MAX_PETS_CAP` (port addition). `2` is the original: the Case's two pet slots. Above 2, arrows beside the Case's two slot buttons page through more slots, and one empty "Pick A Pet" slot is always ready until this many pets are out. Players may choose another limit, up to the cap, in General Options > Gameplay. Their choice is kept per browser and applies on reload. See [More pets out](../petz/pets/more-pets-out.md#more-pets-out-port-addition). |
| `PETZ_MAX_PETS_CAP` | `100` | The most pets out a player may choose, an integer from 2 to 100 (port addition). General Options offers 2 up to this number, and a choice stored before the cap was lowered gives the cap. An explicitly set `PETZ_MAX_PETS` above it stops the server at startup. For the measured memory and update cost of bringing pets out, see [what to expect with many pets out](../petz/pets/more-pets-out.md#what-to-expect-with-many-pets-out). |
| `PETZ_MAX_HOSTS` | `1` | Most hosts at once by default, `1` or `2` (port addition). `1` is the original: one host at a time in each room. At `2` a room's two hosts, one of each animal, can visit together (a Dogz or Catz game, which has one animal, stays at one). Players may choose either in Options > Hosts Options; a player who has not changed it follows this default, and a changed choice is kept per browser (with the room choices) and applies at once. Earlier choices made in Cheat Options carry over. Any other value stops the server at startup. See [Hosts Options](../petz/interface/menus.md#native-page-menus-go-to-and-options). |
| `PETZ_HOSTS_WITH_MANY_PETS` | `false` | Hosts visit even with many pets out, by default (port addition). `false` is the original: no host comes while more than two pets are in the room. `true` lets hosts come however many pets are out. Players may change it in Options > Hosts Options, below Most hosts at once; as with that setting, this is the default until a player changes it, and a changed choice is kept per browser. |
| `PETZ_LOCAL_FILES_MAX_MB` | `1024` | The most a player's own files in [File > File Manager...](../interface/local-files.md#file--file-manager) (skins, songs, breeds and palettes; playscenes and pets are kept elsewhere) may take together, in MB (MiB): an integer from 16 to 4096 (port addition). One file is still at most 32 MiB. It is bounded because the browser keeps the files beside the game's own data, so a phone runs out of storage first, and because a start on the main thread (`?runtime=main`) reads every file that is on. In the worker runtime (the default) a start reads a file only when the game opens it, and Back Up and Restore hold about one file at a time: measured in Chromium at a phone's size, 1 GB of them changed neither the running game's memory nor the start's peak, and Back Up rose 122 MiB above the running game ([what a start and Back Up hold](../interface/local-files.md#how-local-files-are-stored)). File > Back Up... carries at most 4 GiB and 65,534 files in all. Lowering it deletes nothing: a player who keeps more keeps every file and each still works, the window's usage line shows their total against the limit, and new files are refused with a sentence until they fit again. Restore refuses a backup whose local files take more, whole and with that reason. Any other value stops the server at startup. |
| `PETZ_ASSET_DELIVERY` | `all` | How the browser gets the game's files (port addition). `all`: every file before the game starts, as always (a room's file that travels as a JPEG XL form is rebuilt when the room is first entered, [shipped pictures](../formats/jpeg-xl-pictures.md#shipped-pictures)). `rooms`: the start downloads everything except the rooms the player is not in; a room's files are fetched when the player goes there, with the world held under the loading line, and, unless `PETZ_ASSET_BACKGROUND=false` or the browser asks to save data, in the background after the start. `shadow`: the same start and the same play as `all`; the game also keeps the ledger a rooms-on-demand session would have (`web/petz/native-asset-store.js`) and records every native read outside it, a testing aid with no player-visible change. Any other value stops the server. See [load on demand](assets-and-running.md#load-on-demand-rooms). |
| `PETZ_LOCAL_FILES_MAX_FILES` | `1000` | The most files a player may keep there: an integer from 16 to 10000 (port addition), with the same rules. A backup holds at most 65,534 files in all. |

The frame rate decides how many in-between frames each update gets; the
interpolation mode decides how they are made. At 20 there are none, whatever
the mode, and no capture runs. With `pose`, pets get pose renders at the
in-between phases (one at 40, two at 60) when updates leave time, and
translation otherwise. With `translation` moving actors slide, and with `off`
every mode shows each update as published. Phases are chosen by elapsed time,
so 40 and 60 look the same on 60, 120 and 144 Hz displays.

Presentation FPS, in the Display group inside General Options, keeps
the keys of the former Frame Rate menu, so existing deployments still apply:
the control key is `menu.options.frame_rate` and its rates are
`command.61020` (20), `command.61040` (40) and `command.61060` (60). For
example `PETZ_UI_HIDDEN=menu.options.frame_rate` removes the control and
`PETZ_UI_DISABLED=command.61020` keeps 20 listed but unavailable. The Options
menu itself no longer has a Frame Rate submenu.

The FPS / TPS overlay switch in Display is
`menu.options.general_options.fps_overlay`. Hidden, the switch is left out and
the overlay never shows; disabled, the switch is shown but cannot change.

The Use GPU drawing switch in Display is
`menu.options.general_options.gpu_drawing`. Hidden, the switch is left out and
GPU drawing is never used, whatever a browser has stored, and no GPU
detection runs; disabled, the switch is shown but cannot change, and what
applies is the choice the player stored earlier or, without one, the default:
on where the browser has a GPU for WebGL2, off elsewhere. A deployment that
wants GPU drawing off for everyone hides the key. There is no `.env` setting
for it: the default comes from the detection in each browser. See
[GPU drawing option](../petz/engine/rendering.md#gpu-drawing-option).

The voice command feedback switch in Help is
`menu.options.general_options.voice_feedback`. Hidden, the switch is left out
and the "Heard: ..." line never shows; disabled, the switch is shown but
cannot change. It is also left out when Voice Commands is hidden
(`menu.options.voice_commands` or `command.61203`). There is no `.env`
default for it, as for the overlay: it starts on.

Fast weather is always active. Earlier browser preferences are ignored.

The next four switches are in Options > Behavior Options (Cats hunt and eat
mice in the Goals list of the Catz tab, the others under Extra Options; earlier
builds had them in General Options > Pets). Their defaults, their
browser preferences and what they do did not change. Their UI availability
keys are now `menu.options.behavior_options.*`; the earlier
`menu.options.general_options.*` names of the four are still accepted in
`PETZ_UI_HIDDEN` and `PETZ_UI_DISABLED` and mean the same control, so an
existing `.env` keeps working. Hiding all of General Options
(`menu.options.general_options`) no longer hides them; hide
`menu.options.behavior_options` or the single keys for that.

Both neglect switches are on by default.

| Setting | Deployment default | Browser preference | UI availability key |
| --- | --- | --- | --- |
| Prevent neglect while put away | `PETZ_PREVENT_PUT_AWAY_NEGLECT=true` | `petz-port.neglect-put-away` | `menu.options.behavior_options.neglect_put_away` (earlier `menu.options.general_options.neglect_put_away`) |
| Prevent neglect while game is closed | `PETZ_PREVENT_OFFLINE_NEGLECT=true` | `petz-port.neglect-offline` | `menu.options.behavior_options.neglect_offline` (earlier `menu.options.general_options.neglect_offline`) |

A stored browser choice overrides its deployment default. Hidden controls keep
the configured choice in effect; disabled controls display it without allowing
changes. These switches protect only recorded intervals of their own kind.
They do not heal existing neglect, freeze age or stop other needs, and they do
not stop File Manager's Neglect, which sets neglect directly. Timing
metadata is stored separately under the runtime storage namespace's
`:neglect-timing` key; it is not added to `.pet` files. Tracking starts in this
browser and does not infer past protected time for newly imported pets.
Reset rooms/settings preserves existing timing credits while resetting future
protection preferences; deleting all pets removes the timing ledger too.
See [runtime semantics](../petz/pets/neglect-and-growing-up.md#independent-neglect-protection).

The two optional feeding rules on Behavior Options' Catz tab are independent
port additions and default off:

| Setting | Deployment default | Browser preference | UI availability key |
| --- | --- | --- | --- |
| Cats hunt and eat mice | None, starts off | `petz-port.cats-eat-mice` | `menu.options.behavior_options.cats_eat_mice` (earlier `menu.options.general_options.cats_eat_mice`) |
| Cats eat fish from bowls | `PETZ_CATS_EAT_FISH=false` | `petz-port.cats-eat-fish` | `menu.options.behavior_options.cats_eat_fish` |

Mouse hunting is controlled by the player's choice and has no environment
override. `PETZ_CATS_EAT_FISH` must be `true` or `false`. Anything else stops the
server at startup. It reaches the page as `catsEatFish` in `/api/runtime-config`,
and a stored browser choice overrides that default. Changes to either setting
apply at once. Hidden, a row is left out and its configured
choice (the stored one, or the default) stays in effect. Disabled, the row shows
that choice without allowing a change. Reset Game removes both stored choices
and Back Up carries them. See [Cats eat mice](../petz/pets/cats-eat-mice.md) and
[Cats eat fish from bowls](../petz/pets/cats-eat-fish.md).

The Petz grow up while game is closed switch in Behavior Options' Extra
Options group (port addition, a deliberate deviation)
defaults off, the exact original:

| Setting | Deployment default | Browser preference | UI availability key |
| --- | --- | --- | --- |
| Petz grow up while game is closed | `PETZ_GROW_WHILE_AWAY=false` | `petz-port.grow-while-away` | `menu.options.behavior_options.grow_while_away` (earlier `menu.options.general_options.grow_while_away`) |

`PETZ_GROW_WHILE_AWAY` must be `true` or `false`; anything else stops the
server at startup. It reaches the page as `growWhileAway` in
`/api/runtime-config`. A stored browser choice overrides the deployment
default. The game reads the choice once, when it starts, so a change applies
at the next start. Hidden, the row is left out and the configured choice (the
stored one, or the default) stays in effect; disabled, the row shows it
without allowing a change. Reset Game removes the stored choice and Back Up
carries it, as for the other `petz-port.` settings. See
[Growing up while the game is closed](../petz/pets/neglect-and-growing-up.md#growing-up-while-the-game-is-closed-port-addition-deliberate-deviation-off-by-default).

The Draw name tags on petz switch in General Options' Gameplay group (port
addition, after the PetzA add-on's option;
presentation only) defaults off, the original picture:

| Setting | Deployment default | Browser preference | UI availability key |
| --- | --- | --- | --- |
| Draw name tags on petz | `PETZ_NAME_TAGS=false` | `petz-port.name-tags` | `menu.options.general_options.name_tags` |

`PETZ_NAME_TAGS` must be `true` or `false`; anything else stops the server at
startup. It reaches the page as `nameTags` in `/api/runtime-config`. A stored
browser choice overrides the deployment default and a change applies at once.
Hidden, the stored choice (or the default) still applies; disabled, the box
shows it without allowing a change. Reset Game removes the stored choice and
Back Up carries it. The Petz Photo dialog's Name tags box
(`petz-port.photo-name-tags`) has no deployment default: it starts unticked.
See General Options in the [game interface](../interface/README.md) for what the tags are.

The Don't show the Happy Pet Certificate box in General Options' Gameplay group (port addition) defaults on, so a pet earns the certificate without its window and music stopping the game. Set `PETZ_HIDE_HAPPY_PET_CERTIFICATE=false` to show the original window by default:

| Setting | Deployment default | Browser preference | UI availability key |
| --- | --- | --- | --- |
| Don't show the Happy Pet Certificate | `PETZ_HIDE_HAPPY_PET_CERTIFICATE=true` | `petz-port.hide-happy-pet-certificate` | `menu.options.general_options.hide_happy_pet_certificate` |

`PETZ_HIDE_HAPPY_PET_CERTIFICATE` must be `true` or `false`, and anything else stops the server at startup. It reaches
the page as `hideHappyPetCertificate` in `/api/runtime-config`. A stored browser choice overrides the deployment
default, and a change applies at once. Hidden, the stored choice (or the default) still applies. Disabled, the box
shows it without allowing a change. Reset Game removes the stored choice and Back Up carries it. See
[The Happy Pet Certificate](../petz/pets/adoption.md#the-happy-pet-certificate).

The Skip the intro switch in General Options' Intro group (port addition) is
the player's own and has no deployment default: it starts off.

| Setting | Deployment default | Browser preference | UI availability key |
| --- | --- | --- | --- |
| Skip the intro | none (off) | `petz-port.skip-intro` | `menu.options.general_options.skip_intro` |

On, a start shows none of the opening Intro pages, whatever First Time Run and
`PETZ_INTRO_ALWAYS` say; the game reads it when it starts, so a change applies
at the next start. Hidden, the stored choice still applies; disabled, the box
shows it without allowing a change. Reset Game removes the stored choice and
Back Up carries it. See [Options windows](../petz/interface/options-windows.md).

The background mute check box in Sound Options is
`menu.options.sound_options.background_mute`. Hidden, the box is left out
and the game is never muted in the background; disabled, the box is shown
but cannot change. It has no `.env` default; it starts off.

General Options places original and browser settings in one client area with
labelled groups and a shared OK, Cancel and Help footer. Display contains frame
rate and the rate overlay; Pets contains the two neglect protections, Cats hunt and eat mice and Petz grow up while game is closed. Browser preferences preview immediately. OK keeps their
values; Cancel, Escape and the window close button restore the values from
when the dialog opened.

Language is currently English only, stored per browser as `petz-port.language`.
`menu.options.general_options.language` hides or disables the select through
the usual UI policy. There is no locale environment variable. Reset
rooms/settings clears this preference; native resources remain unchanged.

Keybind Options is controlled by `menu.options.keybind_options` and `command.61206`,
under `menu.options`. Its per-browser `petz-port.keybinds` record maps the camera
and four original toy-driving controls to distinct keys (or unassigned). Defaults
are Space and the arrow keys. Changes save immediately; Cancel restores the opening
snapshot even when a worker preview is pending. Player backups include this record;
Reset rooms/settings clears it. There is no keybind environment default.

Photos and postcards are always stored as JPEG XL. The Petz Photo dialog has no
Format selector; an old `petz-port.photo-format` preference is ignored without
rewriting existing pictures. `photo.format` and its earlier alias
`menu.options.general_options.photo_format` remain accepted compatibility keys
with no visible control. The Picture Gallery retains its download format choices.

The dialog's **Toyz** and **Transparent** boxes are stored as
`petz-port.photo-toys` (`false` once unticked; toys are in a photo otherwise)
and `petz-port.photo-transparent` (`true` once ticked), written only when the
player changes them, kept at once, cleared by Reset rooms/settings and handed
to MAIN and WORKER by the page owner. `photo.toys`,
`photo.transparent` and `photo.gallery` (the dialog's Gallery button), or
the container `photo`, hide or disable each; Gallery is also left out
where the Picture Gallery's own keys hide or disable the gallery. The Picture
Gallery's own kept choices (`petz-port.gallery-sort`, `petz-port.gallery-download`,
`petz-port.gallery-details`; see [storage](../petz/interface/file-storage.md#photos)) have no
deployment keys and are not cleared by Reset rooms/settings. The
original's Auto Save Photos option has no key: it is not shown or used, and a
value stored for it is ignored. The earlier key `photo.options` (the Options >
Photo Options... row, which is gone) is accepted and does nothing.

File > Picture
Gallery... is `menu.file.picture_gallery` or `command.61404` (or the container
`menu.file`): hidden or disabled, the window cannot be opened, so the row is in
neither File menu, Select a Picture has no Picture Gallery... button, and an alternate
press on the Case's camera button is the game's, as any other press. General Options no longer shows Auto Save Photos or Include
Background In Photos; they had no UI restriction keys. The Petz Photo
dialog's Background box has none; its port controls have theirs (above).

The Go To popup's rows use the container `goto` and their labels, for example
`goto.www_petz_com` (`command.11020`) and `goto.petz_publisher`
(`command.11022`). `PETZ_UI_HIDDEN=goto.www_petz_com,goto.petz_publisher`
removes the two website rows and the separator before them; the other rows,
their order and their command IDs are unchanged (the order is the browser's
presented order: the Fantasy Castle and the Haunted Mansion are shown with the
travel scenes; their keys are still `goto.fantasy_castle` and
`goto.haunted_mansion`). Without these keys Go To shows
every original row. `menu.web` covers only the menu-bar Web menu. A hidden
`command.<id>` of a Go To row (for example `command.11021`, Exit) also removes
that row from Go To.
The Playpen's row (a port addition from Petz 4, see
[The Playpen](../petz/world/playpen.md#go-to)) is `goto.playpen` or
`command.11018`. Hidden or disabled, Go To offers no way into the Playpen. A
game closed in the Playpen still starts there: the keys act on the rows, not on
the room a start returns to.

The Intro pages' How to Order button is `intro.how_to_order`
(`command.2000`); see [How to Order on the Intro pages](#how-to-order-on-the-intro-pages).
Their Next button is `intro.next`; see [Next on the Intro pages](#next-on-the-intro-pages).
Their Previous button is `intro.previous`.

The search button of the open Case inventory (a port addition) is
`case.search`, with `case` as its container. Hidden or disabled, the button
never appears and there is no search (a disabled
search is not shown either). Neither changes the inventory itself.

The search field and the kind list of the Salon's clothes closet (port
additions) are `closet.search` and `closet.category`, with `closet` as their
container. Hidden or disabled, the control is left out of the strip on the
wardrobe; with both gone the strip never appears and nothing can filter the
closet. The closet itself, its arrows and its mouse wheel (which has no key)
are unchanged. See
[the closet's wheel, search and kinds](../petz/world/salon-and-clothes-closet.md#closet-wheel-search-and-kinds-port-additions).

The Adoption Center's rehoming controls (port additions) are `adoption.rehome`
(returning a pet: the Return a Pet dialog), `adoption.rehome.share` (its "Let
another player adopt this pet" check box) and `adoption.looking_for_home` (adopting
a pet another player gave up: the Petz Looking for a Home list), with `adoption` as
their container. One button opens both uses. It is drawn while either use is shown
(with both hidden Go To keeps its full width) and is drawn greyed and does nothing
while neither is allowed. The button opens the adoption list when allowed and
the return dialog otherwise. Hiding `adoption.rehome` leaves the list for adopting
only. The last two keys exist only with rehoming enabled; see
[Rehoming between players](#rehoming-between-players).

Sending a Marble Vase with flowers to another room (a port addition, see
[Sending a Vase of flowers to another room](../petz/interface/rehoming-and-sharing.md#sending-a-vase-of-flowers-to-another-room))
is `vase.send`, with `vase` as its container. Hidden or disabled, a right-click
on the Vase does nothing, as in the original, and no room list exists. The
rooms its list offers follow the Go To keys: a scene hidden or disabled with
`goto.<label>` (or a custom playscene with `goto.custom_scenes` or
`goto.custom_scenes.<label>`) is not offered as a destination. A `command.<id>`
key of a Go To row does not affect the list.

Hidden takes precedence over disabled. A container key applies to every
option under it. Empty lists impose no deployment restrictions; the game's
own state can still hide or disable controls. Deployment settings never
force an unavailable native command to become available.

### Skipping the pre-game pages

With `PETZ_SKIP_PREGAME=true` the page starts the game itself, without the
Run click. Each opening Intro page is answered by pressing its own
enabled Next button, or Finish on the last page, one browser task after the
page opens. The original dialog code handles those presses exactly as it
handles a click. Resource loading, Case loading, pet admission and timers run
in their original order. The game then opens the scene the original chooses,
the Family Room with saved pets admitted or the Adoption Center when no pets
are saved.

- Only the opening Intro pages are answered. Help > Startup Screens and other
  dialogs opened during play still wait for the player.
- The registration dialog never opens in this build, so there is nothing to
  skip.
- Browsers start audio only after a user gesture, so sound begins on the first
  click or key press in the page.
- If `toolbar.start` is hidden or disabled, the page does not start by itself.

### Adoptable pigs and bunnies

`PETZ_PIGS_BUNNIES=true` (the default) lets Pick A Pet list Petz 5's hidden Pig
and Bunny (it is the default of each, which the player can change for each),
read from `Resource\Pigz\Pig.pig` and `Resource\Bunnyz\Bunny.bunny`.
They arrive able to breed, and a pig may have a litter only with a pig, a bunny
only with a bunny. Strays stay cats and dogs. `false` is the exact original.
The pig and the bunny each have a box, the one row of File > File Manager' Breeds:
Pigz and of Breeds: Bunnyz; each keeps a per-browser choice (`petz-port.pigs`,
`petz-port.bunnies`), and the single choice the former General Options box kept
(`petz-port.pigs-bunnies`) sets both the same, once. Without a stored choice the
deployment default applies to each. It is read when the game loads, so a change
applies on reload; while the player keeps a pig or a bunny its box cannot be
unticked. `menu.options.general_options.pigs_bunnies` keeps its name and governs
both boxes: hidden, the rows are listed without a box and the choices keep their
values; disabled, a change is refused ("Pigs and bunnies cannot be turned on or
off in this game."). Gate runs set
`PETZ_PIGS_BUNNIES=false` in the environment (it overrides `.env`); Node
fixtures pass no setting, so both run the exact original.

## Rehoming between players

The Adoption Center's split Rehome row (a port addition, see
[Game interface](../petz/interface/rehoming-and-sharing.md#rehoming-a-pet))
divides the bottom-right panel slot into **Adopt** (left) and **Rehome**
(right). **Rehome** always lets a player return a pet for good. With
`PETZ_REHOMING_ENABLED=true`, **Adopt** opens **Petz Looking for a Home**, and
**Rehome** opens the return dialog with **Let another player adopt this pet**.
Choosing a listed pet brings it out of the Adoption Center's door for a visit,
where it can be adopted with Adopt Now or sent back in. Off (the default),
**Adopt** is disabled unless the player selects a custom Rehome server in Online
Options, **Rehome** opens the private return dialog directly without the sharing
check box, `/api/rehoming/pets` and its actions answer 404 and the runtime
configuration has no `rehoming` block. Restart the server and reload open game
pages after changing these settings.

| Setting | Default | Meaning |
| --- | --- | --- |
| `PETZ_REHOMING_ENABLED` | `false` | Store offered pets and list them for adoption. |
| `PETZ_REHOMING_DIR` | `local/rehoming` | Private directory for waiting, visiting and recently adopted pets. Relative paths resolve against the code checkout. Docker Compose sets `/data/rehoming` on the private data volume. |
| `PETZ_REHOMING_MAX_PETS` | `300` | Most active pets at once, including pets out for a visit. Set 1–300. Older settings from 301 to 10000 use the ceiling of 300. |
| `PETZ_REHOMING_MAX_TOTAL_BYTES` | `83886080` | Combined storage including recovery copies, portrait masks, custom files and their manifests (80 MiB by default). Allowed range 1048576–1073741824. |
| `PETZ_REHOMING_MAX_PET_BYTES` | `262144` | Largest pet file (256 KiB); allowed range 65536–1048576. Game-made pets are about 60 KiB. |
| `PETZ_REHOMING_UPLOADS_PER_IP_DAY` | `3` | Offers per client address in 24 hours; allowed range 1–100. Every admitted attempt counts, valid or not. |
| `PETZ_REHOMING_ADOPTIONS_PER_IP_DAY` | `5` | Adoptions per client address in 24 hours; allowed range 1–100. Counted when the server accepts an adoption; an address with none left cannot start a visit either. |
| `PETZ_REHOMING_VISITS_PER_IP_DAY` | `20` | Visits (pets brought out) per client address in 24 hours; allowed range 1–500. Counted when the claim succeeds, whatever the visit's end. |
| `PETZ_REHOMING_ADOPTED_RETENTION_HOURS` | `72` | Hours to keep [private recovery copies](#recovering-an-adopted-pet) after adoption. Set a positive whole number. |
| `PETZ_REHOMING_VISIT_SECONDS` | `60` | How long a visiting pet stays out before it walks back in by itself; allowed range 30–1800 seconds of game time. Sent to the page in the runtime configuration (`rehoming.visitSeconds`). |
| `PETZ_REHOMING_NAME_FILTER` | `true` | The [name check of shared pets](#name-check-of-shared-pets); `false` turns it off. Used only with rehoming enabled. |
| `PETZ_REHOMING_ALLOWED_ORIGINS` | empty | On a custom Rehome server, list the exact game page origins allowed to use its Rehome API, separated by commas. For players using the official web game, use `https://reframed.petzonline.party`. Each entry is an HTTP(S) origin with an optional port. An empty list keeps browser access same-origin. |
| `PETZ_REHOMING_BLOCKED_WORDS_FILE` | empty | Optional file of your own blocked words; a relative path resolves against the code checkout. |
| `PETZ_REHOMING_ALLOWED_WORDS_FILE` | empty | Optional file of words the built-in lists block and you accept. |

**Storage.** The server creates `available/`, `claimed/` and `adopted/` on
first use and refuses a directory inside the served web, asset or content-image
directories. File names are generated (`<id>.<hash>.<hash>.pet`); no request names
a path, and nothing in the directory is served. An unexpected file in a listing or
recovery directory stops the feature with HTTP 503 until an operator removes it.
Quotas count waiting, claimed and interrupted (`.pending-*`) files. Recovery copies
count only toward the byte limit. Checks use a lock shared by server processes. At either limit, offers fail with HTTP 507 and the player
keeps the pet. Waiting pets stay listed regardless of age. A visit reserves the pet's
place until adoption or its return to the list. Adoption or withdrawal frees the place.
Lowering a limit preserves existing pets and blocks new offers until they fit again.
An operator can remove a waiting pet by deleting its file while the server is stopped.

**Limits per client.** The daily allowances use the crash-report address rules: the
direct peer address, or, from `deploy/server.py`, the single `X-Petz-Client-IP` value
only when the peer is `PETZ_TRUSTED_PROXY_HOST`. Counters are kept in memory per server
process and start again after a restart; behind a proxy without that setting every
player shares the proxy's allowance. Two requests are processed at a time; others get
HTTP 503. POST requests must come from the game page (same `Origin` and `Host`,
`Sec-Fetch-Site` same-origin when sent).

**Custom files with shared pets.** A pet can include up to 64 File Manager
resources totaling 32 MiB. A reverse proxy needs a request body limit of at
least 45 MiB on the offer route to accept the largest base64 transfer.
`PETZ_REHOMING_MAX_PET_BYTES` still limits the pet itself. The server stores
the files by number under `files/<id>/` with sizes and SHA-256 digests in
`manifest.json`. Withdrawal or expiry of the recovery copy removes the package. Releasing a
visitor keeps it with the listing. The server checks names, sizes, file
signatures and the breed path. The recipient runs File Manager's format checks
before installation. Shared files are untrusted player content. The server
does not remove metadata from their contents.

**Checking a pet.** An offered pet arrives as base64 in a JSON body. The server decodes
it within the size limit and reads the whole file with `server/petz/pet_file.py`, in the
order the game's own reader uses: the current Petz 5 format (`0x0acb0003`) and both
checksums; the pet name (1–64 printable characters that can be a file name), a known breed
or one supplied with its matching breed file, and its `\Resource\<folder>\<breed>.<ext>` path; every
fixed count the game writes (saved colours, genome, attitudes) exactly, every variable
count and string bounded (4096 rows, 255-byte names, 64 KiB per LnZ text of printable
characters), the section markers, a family tree at most 64 generations and 1024 entries,
the picture marker and one 108×80 24-bit picture, and no byte after it. A dependent
newborn, or a mother whose newborns are kept in her file, is refused. Four kinds of value
that a hand-edited pet can hold and the game itself accepts are not refused but repaired
in the stored copy (`sanitize`), without a message: a sex or spayed byte above 1 becomes 1,
a saved trait outside 0 to 100 is brought into that range, and a byte of the LnZ text the
game does not write becomes a space or `?` (see
[A hand-edited pet](../petz/interface/rehoming-and-sharing.md)); the player's own pet is not
changed. Garbage, other
file types, truncated files and oversized fields are refused with HTTP 422 before
anything is stored; the player keeps the pet. The adopting browser reads the file again
with the same rules (`web/petz/browser-rehoming-pet-file.js`), and so does the adopting game,
before the game's own pet-file loader reads it into a visiting pet; a file that fails is
released at once and the list dialog says why, with the game left running.

**What another player can see.** Before storing, the server empties the owner name (the
zero-length text the game writes for no owner name), replaces every adopter name in the
family tree with "unknown" (the game's own word for an owner who never entered a name,
its string 0x1c02; an empty adopter would be drawn as "(null)" in the Family Tree),
empties the Petz Profile comment and drops the saved comment rows, recomputes both
checksums and reads the result again. A claim hands the pet over through the same step
again, so a pet stored by an earlier version leaves as this version stores pets; the
stored file itself is not rewritten. The adopting game, for its part, empties the owner
text of whatever file it is handed before the pet comes out, so the naming dialog's
"Your Name" is always the adopting player's own
([Game interface](../petz/interface/rehoming-and-sharing.md#rehoming-a-pet)). Adopt Now
then records the new owner and adopter as for any adoption. The listing gives an id, the pet's name, breed, species and whether files are attached. The
preview of one listed pet (`GET /api/rehoming/pets/<id>/preview`, shown beside the
list) adds what the strict reader finds about the pet itself in the stored file: its
age value, gender, whether it is spayed or neutered, pregnant, purebred, born or
adopted and on what date; the time the file was stored; and the file's picture block
(the saved 108×80 picture) for the browser's own bounded picture reader. It answers
only for a pet waiting in `available/` (404 for a pet out on a visit, an unknown id,
or with rehoming off; 400 with a query string), reads one file of at most
`PETZ_REHOMING_MAX_PET_BYTES`, carries no owner, comment, path or token, and, like
the listing, is not counted against the daily allowances. For a pet with extra files it also returns their names, categories, sizes and SHA-256 digests. A claim for that pet must include `{"files":true}`. Text a
player typed that still reaches another player: **the pet's name** (in the list, the
Case, the Petz Profile and the Family Tree) and **the names and breed texts of its
relatives** in the Family Tree (typed by whoever named them; a pregnant pet's file also
carries the record of its unborn litter, with both parents' names). The
[name check](#name-check-of-shared-pets) reads all of these. A modified client could
hide other text in fields the game never shows (the LnZ appearance text and the
appearance records' texts), within the limits above; nothing displays those fields.
The saved picture is 108×80 pixels of the player's choosing (the game takes it; a
modified client could send any picture) and no check reads pictures: moderators who
allow open sign-up should look at the waiting pets from time to time.

### Name check of shared pets

A shared pet keeps its name, so with `PETZ_REHOMING_NAME_FILTER=true` (the default) the
server refuses an offer whose pet name contains a blocked word: HTTP 422 `name-blocked`,
nothing is stored, the player keeps the pet and is told to rename it
([what the player sees](../petz/interface/rehoming-and-sharing.md#rehoming-a-pet)). What happens to each text of the
file:

| Text | Where in the file | Shown | At upload |
| --- | --- | --- | --- |
| Pet name | header, bytes 2–0x101; again as the name of the pet's own family record | both lists, the visit notice, the naming dialog, the Case, the Petz Profile, the Family Tree | checked in both places; the offer is refused if either fails (Rename changes both) |
| Owner name | after the family tree | the previous owner's Petz Profile | always emptied, not checked: the zero-length text the game itself writes for a pet without an owner name |
| Adopter names | each family record | Family Tree | always replaced by "unknown", not checked |
| Petz Profile comment and saved comment rows | after the owner name | the previous owner's Petz Profile | always emptied and dropped, not checked |
| Relatives' names and breed texts | each family record (the tree, and an unborn litter's record) | Family Tree | checked; one that fails is stored as "Unknown" and the pet is accepted, because a player cannot rename an ancestor |
| Breed | header | lists, Petz Profile | must be a breed of `web/content/pet-names/en` |
| LnZ appearance text, appearance record texts | appearance block | nowhere | bounded, not checked |
| Picture | end of the file | lists, Petz Profile, Family Tree | format and size only |

The log line of a refusal carries no name (`Rehoming: an upload was refused by the name
check`).

**How a name is read** (`server/petz/name_filter.py`; the lists and tables are
`server/petz/name_filter_words.py`). Capitals and small letters are the same. An accented
letter is its base letter (é is e, ß is ss; the file's bytes are Windows-1252). A digit
or symbol that looks like a letter is read as that letter, and both ways when it looks
like two (0 o, 1 and ! i or l, 2 z, 3 e, 4 and @ a, 5 and $ s, 6 and 9 g, 7 and + t,
8 b, and €, £, ¢, ¥, §). Everything else separates words. Then:

- 48 strong words are blocked **anywhere** inside a word, with any letter repeated
  ("fuuuck"), so also glued to other words.
- 144 words that are innocent inside other words (the "ass" of Cassie, the "cock" of
  Cockapoo, the "tit" of Titan) are blocked only as a **whole word**, also with -s or
  -es and with a letter typed three or more times for one ("asssss"). A look-alike digit
  or symbol also ends a word, so "ass2" and "2ass" are blocked while "ba55" (bass) is not.
- Letters or pieces typed apart are read together: "s h i t", "f.u.c.k" and "fu ck" are
  blocked, because the pieces make exactly a blocked word. "Bass Hit" and "Shi Tzu" are
  not: theirs do not.
- 65 **allowed** words protect what they contain, as a whole word or written apart:
  Shitake, Shiitake, Scunthorpe, Japanese family names in -shita, Pussycat and Pussy Cat,
  Moby Dick, Cock-a-poo, Peacock, Van Dyke, Doo Wop, Tit for Tat. "Shitakeshit" is still
  blocked.
- A name longer than 64 characters (the longest pet name the game writes) fails unread.

The lists are English, with eighteen of the best-known Spanish, French, German, Italian,
Portuguese and Polish words. Decisions built into them: mild words (butt, poop, fart,
damn, hell, crap) are not listed; the bare word "Dick" is blocked although it is also a
given name, while Dickens, Dickie and Moby Dick pass; "Pussy" alone is blocked, Pussycat
and Pussy Willow pass; "Sexy" is blocked; "Negro" (the everyday Spanish word, a common
name for a black pet), "Coon" (Maine Coon) and "Gypsy" are not blocked. Change any of
these with the two files below. No list catches everything: a determined player can
still spell around it, and pictures are not read.

**The page's own check.** The return dialog makes the same check before any upload. The
runtime configuration carries only `rehoming.nameFilter: true`; the page fetches the
rules (`GET /api/rehoming/name-rules`: the built-in lists and tables merged with the two
files below; 404 with the check or rehoming off) when a player opens the return dialog
with the sharing box available, and keeps them for the page's lifetime. The word lists
therefore reach the browser of a player who is about to share a pet; nothing shows them.
`web/petz/browser-rehoming-name-filter.js` is the same reader, and a test runs both over the
same 13,000 names. Without the rules (no answer, a malformed answer) the page blocks
nothing and the server decides.

**Your own words.** `PETZ_REHOMING_BLOCKED_WORDS_FILE` and
`PETZ_REHOMING_ALLOWED_WORDS_FILE` name UTF-8 text files, one word per line, `#` starting
a comment, at most 2000 words and 64 KiB each, read when the server starts; a missing
or malformed file stops the start and the message names the file and line, never the
word. A word is 2 to 32 letters (accents allowed; they are read as their base letters).
In the blocked file a plain word is blocked as a whole word, and written between
asterisks it is blocked anywhere:

```text
# blocked.txt
zorp        # "Zorp", "z0rp", "Z O R P", "Zorps": blocked; "Zorpy": not
*blarg*     # blocked inside any name
```

An allowed word frees exactly that word: with `dick` in the allowed file a pet named
Dick can be shared, and Dickhead still cannot. Restart the server after editing either
file. With Docker Compose, put the files on the data volume (for example
`/data/name-filter/blocked.txt`) and set the two variables to those paths.

**Pets already stored.** The check is made again when pets are listed, so a pet stored
before the check existed, or before a word was added, is covered: a waiting pet whose
name, or a relative's name or breed text, fails is not listed, previewed or handed out.
Its file stays in `available/`; each file is read once per server start and the log
says `Rehoming: stored pet <id> is hidden by the name check`. To review them, run in
the project folder (with Compose: `docker compose exec app python -m server.petz.name_filter`)

```sh
python -m server.petz.name_filter
```

which prints each hidden pet's file, its name and the texts that failed (this command,
and only it, prints the names). Then, with the server stopped, delete the file to remove
the pet, or add the word to the allowed file to list the pet again.

**Cost.** A name is at most 64 characters and is read with dictionary lookups and
comparisons of letter runs; no regular expression reads it. On the development machine
a name takes about 0.04 ms (126,000 dictionary words), and the slowest crafted name
(64 look-alike symbols) about 3 ms. The work for one pet's family tree is bounded as
well (each distinct text costs its length plus four per character that is not a
letter, 16,384 in all, about twice what the largest tree the reader accepts costs with
ordinary names); in a crafted tree that would cost more, the texts not yet read are
stored as "Unknown".

**Visits and adopting.** Choosing a pet claims it: the file moves from `available/` to
`claimed/` in one rename, so of two players choosing the same pet one gets it and the
other gets "Someone has already adopted this pet." The claim returns the file and a claim
token, and the pet comes out of the chooser's Adoption Center door. While it is out the
page renews the claim every 30 seconds. A claim lives 120 seconds past its last renewal,
and never longer than `PETZ_REHOMING_VISIT_SECONDS` plus 30 minutes (the margin covers a
game paused or held in a dialog during the visit; the visit clock itself counts game time
and stops meanwhile). An expired claim returns the pet to the list.

When the player adopts the visitor with Adopt Now, the game asks the page, after the
naming dialog and the pledge and before it registers or saves the pet, to have the server
accept the adoption. Only a current claim can be accepted. The server renames the
claimed file into private recovery storage under the lock before acknowledging the
adoption. If the move fails, the claim remains intact. An expired claim cannot be
accepted even if the game still shows the visitor.

A visit that ends any other way (the pet dropped at the door, its time up, the player
leaving the Adoption Center, closing the game or the page) releases the claim at once
where the page is still running, and by expiry where it is not. When an offer was stored
but the offering game could not return the pet, the page withdraws the offer with the
token it received.

### Recovering an adopted pet

The server keeps the offered file as `adopted/<id>.<accepted>.pet` under
`PETZ_REHOMING_DIR`. The ID is the 24-character listing reference. The timestamp
is the acceptance time in Unix seconds. Use it instead of the file's modification
time, which can date back to the original offer.

Set `PETZ_REHOMING_ADOPTED_RETENTION_HOURS` in `.env` and restart
the server. With Compose, recreate the app container so it reads the new
environment. The setting applies to retained files too. Shortening it can
expire existing copies on the next request. The first store operation after
the configured interval removes the recovery copy and its companions.
An idle store cleans up when it is next used. A failed deletion of a pet is
retried on the next operation. A later upload cleans up orphaned companion files.

1. Match the pet reference and time. Verify the recipient separately. The
   reference is public and the backup has no record of who adopted the pet.
2. Copy the matching file to private staging. Keep the stored copy in place.
   For custom content, copy `files/<id>/` and use its manifest to identify
   the numbered files. The optional `portraits/<id>.mask` holds portrait coverage.
3. Check the offered pet and files before returning them privately. They predate
   any new name or edits in the adopting household. The player can import the
   custom files and then the pet in File Manager.

Recovery copies cannot be claimed, previewed or downloaded through the rehoming
API. Do not put them in `available/`. Files deleted before this feature require
a separate backup of the store or a copy of the original pet.

**Not covered.** The file checks bound structure and sizes. They do not prove that every
value inside a well-formed file is one the game's LnZ appearance reader accepts: a pet
crafted by a modified client could still stop the adopting game when the game builds that
pet, which now happens as soon as it comes out of the door for its visit. Pets made by the game pass these checks unchanged. Tests and their
scope are recorded in [Testing](../petz/testing/adoption-and-pet-files.md#rehoming-between-players).

## Mods

**Options > Mods...** (a port addition, see [Game interface](../petz/interface/mods.md#options--mods)
and the [design](../petz/interface/mods.md)) installs data-only resource packs, Case skins and Music
Box tracks, into the player's browser. The game server stores no packs, proxies no
downloads and runs nothing from a pack; these settings only tell the page what it
may do. Off (the default), the menu entry does not exist, the runtime configuration
has no `mods` block and the Content-Security-Policy is unchanged. On with no pack
enabled, the game starts exactly as without the feature. Restart the server and
reload open game pages after changing these settings.

| Setting | Default | Meaning |
| --- | --- | --- |
| `PETZ_MODS_ENABLED` | `false` | Show Options > Mods... and let enabled packs load at start. |
| `PETZ_MODS_CATALOG_URL` | empty | The generated catalog index the page may read: a `/path` on the game's own origin (a static mirror served by your proxy) or an address on one of `PETZ_MODS_ALLOWED_ORIGINS`. It must end in `.json` and carry no query, fragment or credentials. Empty: Browse and Updates say there is no catalog; Installed and Import Package still work. Players cannot enter a catalog address. |
| `PETZ_MODS_ALLOWED_ORIGINS` | empty | Comma-separated origins, at most 16, the page may fetch the catalog and packages from: `https://host[:port]` (plain `http` only for `127.0.0.1` and `localhost`). While the feature is on they are added to the policy as `connect-src 'self' <origins>`. No wildcard, path or other scheme is accepted. |
| `PETZ_MODS_ALLOW_LOCAL_IMPORT` | `false` | Show Import Package... in the Installed view. A local package is checked exactly like a download but was reviewed by no catalog. |
| `PETZ_MODS_BREEDS_ENABLED` | `false` | Allow new Cat and Dog breed packs. Importing a package from disk also requires `PETZ_MODS_ENABLED` and `PETZ_MODS_ALLOW_LOCAL_IMPORT`. Turning off new breed packs keeps previously selected breeds available. |
| `PETZ_MODS_MAX_DOWNLOAD_BYTES` | `67108864` | Largest package file (64 MiB); allowed range 65536–135266304. |
| `PETZ_MODS_MAX_EXPANDED_BYTES` | `67108864` | Largest unpacked pack (64 MiB); allowed range 65536–134217728. |
| `PETZ_MODS_MAX_FILES` | `64` | Most files in one pack; allowed range 1–64. |

The three ceilings only tighten the installer's own limits (the upper ends of the
ranges); nothing in a pack or a catalog can raise them. A pack stored under looser
ceilings than the current ones fails its check at the next start and is left out
with a notice. An invalid value stops the server at startup with a message naming
the setting.

**The catalog host.** The page fetches `index.json`, then one project record when a
player opens a mod, then the chosen package files; it sends no cookies and no
referrer, follows a redirect only to an approved origin, and reads every response
under a byte ceiling and a time budget (20 seconds for JSON, 10 minutes for a
package). A cross-origin host must answer with `Access-Control-Allow-Origin` for the
game's origin (or `*`); the game page is cross-origin isolated, which does not
restrict these CORS requests. Package addresses in a record are relative paths below
the catalog directory or `https` addresses on an approved origin. Where a host
cannot serve CORS, mirror the catalog directory on the game's own origin and give
its path. The server offers no proxy for other addresses.

**What the browser keeps.** Installed packs, the enabled set and its lockfile are in
the IndexedDB database `petz-mods.packs.v1`, the last good catalog index in
`petz-mods.catalog-cache.v1`, and two small settings keys (`petz-mods.active`,
`petz-mods.boot`) in localStorage. They are separate from pets, playscenes,
photos and uploads. Back Up does not include packs or the lockfile, and Debug
Options' resets do not remove them.

**Menu control.** `PETZ_UI_HIDDEN=menu.options.mods` (or `command.61205`) removes the
entry and `PETZ_UI_DISABLED` greys it, as for the other Options entries; hiding or
disabling it does not stop already enabled packs from loading. To stop packs from
loading, set `PETZ_MODS_ENABLED=false`: stored packs stay in the browser, unused.

## Intro pages (`web/content/intro-page-<n>.md`)

Port addition. One UTF-8 Markdown file per Intro page, next to the editable
Help pages, sets the page's caption, text lines and pictures. Pages are
numbered in the order Help > Startup Screens shows them (the Intro module's
string 1013, "2006 2007 2000"):

| File | Page | Original caption | Text lines | Pictures |
| --- | --- | --- | --- | --- |
| `web/content/intro-page-1.md` | Welcome page (Intro dialog 2006) | Welcome to Petz 5 | 3, never shown: its text area instead (below) | 1 (the Petz 5 logo) |
| `web/content/intro-page-2.md` | Gift page (Intro dialog 2007) | Dogz 5 and Catz 5 are Great Gifts! | 2 | 1 (both boxes in one picture) |
| `web/content/intro-page-3.md` | How To Order (Intro dialog 2000) | How To Order | 5 | none |

Pages 1 and 2 open when the game starts; all three are shown by Help >
Startup Screens. Page 3 is also the page that How to Order (the Intro pages'
button and Help > How To Order...) opens.

Edit a file and reload the game page. The page reads the files and their
images through `/content/` each time it loads (no caching), so no server
restart is needed. For example:

```markdown
---
title: Welcome to Petz 5
---

![logo](images/my-logo.png)

DAY  NIGHT CYCLES - Spend Day and Night playing with your petz in all the scenes.

NEW LITTERZ - Dogz and Catz can now have 1-4 unique Puppyz and Kittenz.

MINI GAMES - Now you can play 5 different mini games with your Petz!
```

**Caption.** The front matter is optional. It starts with a `---` line on the
file's first line and ends at the next `---` line. Its `title:` line is the
dialog caption; a value in matching double or single quotes loses the quotes.
Other front matter lines are ignored. Without a closing `---` line the file has
no front matter and every line is text. The caption bar has room for about
480 pixels of bold caption text; a longer caption ends with an ellipsis.

**Pictures.** A line that holds only a Markdown image,
`![any text](images/<file>)`, replaces the page's next picture: the first
image line the first picture, and so on. The text in the brackets is free and
is not shown. Put the image files in `web/content/images/`;
the file name may use letters, digits, `_`, `-` and dots, and must end in
`.png`, `.jpg`, `.jpeg`, `.gif` or `.jxl` (a GIF shows its first frame). The server
serves them at `/content/images/<file>`. Other addresses, including web
addresses, are not loaded.

A `.jxl` file is a JPEG XL picture. Browsers do not need to support the format:
the game decodes the file with its own decoder, which it fetches only when a
page names such a file. It takes a lossless file with 8-bit sRGB samples and at
most one alpha channel, as a bare codestream or in the container format, up to
4096 pixels a side and 4,194,304 pixels (`cjxl -d 0` from an 8-bit sRGB PNG writes
one; [JPEG XL pictures](../formats/jpeg-xl-pictures.md#pictures-that-are-only-shown)). A
lossy file (XYB colour), one with an ICC profile or one of another sample depth
keeps the original picture, with the warning below. The engine artifact of the build carries the
`.jxl` files of this folder and no other image of it.

The Welcome page ships with an image line,
`![Petz Reframed](images/petz5-reframed-logo.jxl)`: the project's logo,
720 × 405 pixels with a transparent surround, in place of the original Petz 5
logo. Remove the line to show the original picture again (bitmap 2060 of the
Intro module, which is unchanged). The logo's full-size masters are in
`resources/shared/branding/` at the top of the code repository; nothing serves or reads them.

The picture is drawn where the original one is: centred in its picture
control, inside the control's 2-pixel border. A picture larger than that area
shrinks to fit inside it, keeping its aspect ratio; a smaller one keeps its
size, as the original bitmaps do. Transparent parts show the dialog's face
colour. The areas are:

| Page | Picture area | Original picture |
| --- | --- | --- |
| 1 | 409 × 202 pixels | 387 × 194 |
| 2 | 500 × 302 pixels | 600 × 384, shown cropped to the area's middle |

Page 2's two boxes (Catz 5 and Dogz 5) are one picture in one picture control
(bitmap 2070), so page 2 takes one image; draw both boxes in it. A page without
an image line keeps its original picture. An image that is missing, cannot be
decoded or is not under `images/` also keeps the original picture, and the
browser console shows a warning.

**Text.** The other lines are the page's text lines. Blank lines separate
paragraphs. The lines of one paragraph join with a space, so a long paragraph
can be wrapped in the file. A line that ends in `\` ends with a line break
instead, and a line holding only `\` is an empty line; a paragraph holding only
`\` leaves its text line blank. Paragraph 1 goes to the page's top text line, 2
to the next, and so on; a line without a paragraph stays blank, and extra
paragraphs are not shown. The text and the caption are shown as written:
other Markdown formatting is not rendered, `&` is an ordinary character, and
spaces inside a line are kept. The Welcome page is different: its paragraphs,
all of them, are shown in its text area, above the version line
([Changelog on the Welcome page](#changelog-on-the-welcome-page)),
and its own text lines stay blank.

How much text fits, in the template's 6×13-pixel dialog units (MS Sans Serif
8 pt, 13-pixel lines):

| Page | Text lines, top to bottom (width × height in pixels) |
| --- | --- |
| 1 | not used: its box, below the logo and 435 × 194 with the shipped logo, holds the paragraphs and the changelog, which scroll |
| 2 | 174 × 18, 245 × 15: one line each |
| 3 | 297 × 41 (centred), 287 × 75, 273 × 31, 276 × 76 (sunken), 312 × 13: three, five, two, five and one lines |

Longer text wraps and is cut off at the line's bottom, as in a Windows Static,
so only the top few pixels of a further line may show. The original gift
lines, "Dogz 5 and Catz 5 make great gifts!" (35 characters) and "Share the joy
of owning the world's first virtual Petz!" (55 characters), nearly fill their
lines.

**Missing parts.** A missing file, a missing or blank `title:`, a file with no
paragraphs and a file with no image lines each keep the original: the original
caption, text lines or pictures, except the Welcome page's text lines, which
stay blank. Of the buttons only Help (gone from every page) and Done (reads
Play) change, and the Welcome page gains Files and Discord
([below](#help-play-files-and-discord-on-the-intro-pages)).

The files are tracked in Git. They first shipped holding the text the original
pages show, so a page is unchanged until its file is edited. Page 1's template
line reads "DAY & NIGHT CYCLES"; Windows draws that `&` as a hidden mnemonic
prefix, so the page shows "DAY  NIGHT CYCLES" (two spaces), and the shipped
file keeps that shown text. Page 3's file keeps the template's line breaks with
`\` lines. The Welcome page's file holds its title and logo
only; its version line is the changelog's.

Both runtimes apply the files the same way. After the page's `WM_INITDIALOG`
and before it is shown, the title replaces the caption as `SetWindowTextA`
would, and the paragraphs replace the text Statics in reading order. In
`WM_PAINT` the original drawing (41a390) places a bitmap made from the image
instead of the original one. This holds for the opening Intro pages, Help >
Startup Screens and How to Order. See [Intro pages](../petz/interface/intro-pages.md).

### How to Order on the Intro pages

Every Intro page has a How to Order button (control 2000), which opens page 3,
the order page (Intro dialog 2000). Its key is `intro.how_to_order`, with the
command key `command.2000`; `intro` is the container. In `PETZ_UI_HIDDEN` the
button is left out of the page and cannot be activated; in `PETZ_UI_DISABLED`
it stays visible but greyed and unclickable. It is created that way, as if the
dialog template had the button without `WS_VISIBLE` (hidden) and with
`WS_DISABLED`. The key applies to the opening Intro pages and to the same pages
shown by Help > Startup Screens. Help > How To Order... is a separate control,
`menu.help.how_to_order` (`command.20021`). Startup Screens skips the order page when the Intro button is hidden.
Both order controls are hidden by default. To keep both hidden in a custom list:

```dotenv
PETZ_UI_HIDDEN=menu.help.how_to_order,intro.how_to_order
```

No other control on the Intro pages leads to the order page. Next, Previous
and Play do not open it, and the pages have no Help button.

### Next on the Intro pages

`intro.next` (a port key, with `intro` as its container) is the Intro pages'
Next button (control 10001). In `PETZ_UI_DISABLED` the button stays visible but
greyed; in `PETZ_UI_HIDDEN` it is also left out of the page. In both cases the
page is created as the original presents its last page: Next is disabled and
an ordinary push button, and Play (the original Done) is the default button and
has the focus, so Enter finishes the page. The Welcome page is then the only page shown when the
game starts; the gift page is not reached from it, and the order page only
through How to Order. Help > Startup Screens builds its pages from the same
templates, so the key applies there too; that route was not run with the key.

```dotenv
PETZ_UI_DISABLED=intro.next
```

Without the key the pages keep the original order and buttons. With
`PETZ_SKIP_PREGAME=true` no Intro page opens at startup.

The Previous button (control 10000) uses `intro.previous`. Add it to
`PETZ_UI_HIDDEN` to remove the button, or `PETZ_UI_DISABLED` to leave it visible
but unavailable. To hide both navigation buttons, append `intro.next,intro.previous`
to the existing `PETZ_UI_HIDDEN` list. Play stays the default action and the
remaining Welcome actions are centred without empty button spaces.

### Help, Play, Files and Discord on the Intro pages

The port's choices for every Intro page, without a setting: Help (control 9)
is gone, created hidden and disabled, and Done (control 10002) reads Play, the
`intro.play` text of `web/content/ui-en.json` (a label only: the button's own
text, which the game reads, stays what the game set). The Welcome page (Intro
dialog 2006) has two more push buttons (port additions) in its bottom row after
Play, of the other buttons' size and drawn as they are, and both join the
dialog's Tab order. The row's shown buttons are centred, as far apart as the
template's (less in a client too narrow for that):

- **Files** (`intro.files`) opens File > File Manager... over the page, the same
  window as the menu row. The window is the dialog's own: it lies above it and
  takes the input until it is closed. While an Intro page is up the game is
  already there, so the window lists what it lists in the game (the player's
  pets and files and the game's own); what would change the game is refused with
  the window's reason (the game is busy), and at startup its Reload game starts
  the page again at once. `menu.file.local_files` or `command.61403` (or `menu.file`), hidden or
  disabled, hide or grey Files as they do the menu row.
- **Discord** (`action.discord`) is an ordinary link to the project's invitation
  and opens in a new tab, in either runtime.
- **Games** (`intro.games`) exists only with
  [`PETZ_GAME_CHOOSER=true`](deployment-menus-and-routes.md#game-chooser): an ordinary link after Discord, of
  the same size and style, that opens the chooser's page, `/games/`, in the same
  tab. The game learns of the setting through the key `gameChooser` of
  `/api/runtime-config`; with the setting off the key is absent and the page is
  as described here, element for element.

The Welcome page is larger than its template, about 200 pixels wider and 180
taller (`INTRO_WELCOME_EXTRA_WIDTH` and `INTRO_WELCOME_EXTRA_HEIGHT`, dialog
units, in `web/petz/browser-intro-pages.js`), still centred on the game: everything
on it moves right by half the extra width and its buttons down by the extra
height. The changelog box (below) takes the room: 16 pixels in from each side
of the page, from just below the logo to 8 pixels above the buttons, its scroll
bar at its right edge. The page draws its own logo (the image line of
`intro-page-1.md`) two thirds as large as its picture area allowed before,
centred, and the picture area is that much shorter, so the box starts higher;
the phone keeps the same proportion and its own one-column layout. The factor is one constant, `INTRO_WELCOME_LOGO_SCALE` in
`web/petz/browser-intro-pages.js`; the image file is unchanged. The other Intro pages
and the Run overlay show none of this, so it is not shown when
`PETZ_SKIP_PREGAME=true` skips the Intro pages, and Oddballz's Welcome page.

### Changelog on the Welcome page

Add player-facing changes for a pull request in its own file,
`web/content/changelog/YYYY-MM-DD-pr-<number>.json`, using the date of the update
and the pull request number so concurrent pull requests do not conflict on a
shared file. Existing `YYYY-MM-DD.json` files remain valid history. A file contains only a nonempty list of typed changes (a day has no summary: the Welcome
page and the Discord card head each day with its date alone):

```json
{
  "changes": [
    {"type": "fix", "message": "The Toy Case can be moved in front of the Salon closet."}
  ]
}
```

Types are `add`, `fix`, `tweak` and `remove`. Describe what a player can see or do.
CI, Docker, server logging, tests and internal refactoring belong in technical
documentation. Do not include version numbers, bump fields or pending entries.
A message is at most 1,000 characters. Duplicate keys, duplicate pull request
numbers, duplicate lines within the same date, invalid calendar dates and
malformed files fail `python -m tools.shared.check_changelog`.
See [CI checks](ci.md#dated-player-changelog) for required notes and internal-only
exceptions.

**Oddballz has its own changelog**, in the same form:
`web/oddballz/content/changelog/YYYY-MM-DD-pr-<number>.json` (alongside existing
`YYYY-MM-DD.json` history), combined at
`/oddballz/content/changelog.json` and shown on
[Oddballz's Welcome page](../oddballz/page-and-dialogs.md#the-welcome-page) only. Petz 5's Welcome page
shows Petz 5's files only. A change Oddballz players see gets a line in Oddballz's
folder. Petz 5 changes and changes to what the games share (the chooser, shared
windows) go to Petz 5's, with an Oddballz line as well when Oddballz players see them.

The server merges all files sharing a calendar date (existing `YYYY-MM-DD.json`
entries first, then pull request files in ascending numeric PR order) and serves
the combined entries at `/content/changelog.json`, newest date first.
That URL is a live response, not a file to maintain. There is no tracked aggregate
or pending file, and GitHub does not rewrite or commit notes. Both the engine
artifact and the production image include the dated files.

Each entry appears under its date (`YYYY-MM-DD`), followed by its changes after their
type marks (🆕 add, 🐛 fix, ⚒️ tweak, ❌ remove), in a scrolling box below the logo.
The box keeps its place above the buttons, including on phones. Wrapped lines
continue under their text; the scrollbar, keyboard, wheel and touch can scroll
the history. The same dates and marks appear in the
[Discord announcement](ci.md#changelog-on-discord).

The endpoint uses `Cache-Control: no-store`, so an edit to the served files appears
on the next page load without restarting the server. For an image deployment,
new repository notes arrive with the rebuilt image. If a dated file is invalid,
the server returns an error and logs its cause rather than serving a partial
history; the Welcome page continues without the changelog and logs a warning.
