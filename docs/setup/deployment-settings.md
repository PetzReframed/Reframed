# Deployment settings

[Documentation](../README.md) | [Set-up and deployment](README.md)

Copy `.env.example` to `.env` in the repository root. After editing it, restart the local server or recreate the Compose container with `docker compose up -d`, then reload the game page. Values in the process environment take precedence, even when empty.

For menu and button names, see [Toolbar and window controls](#toolbar-and-window-controls) and [Native game menus](#native-game-menus). For container paths, permissions and proxy setup, see [Docker deployment](docker.md).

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
both games. In a browser that is this server unless they name another, and the installed desktop game sends to the
public site ([Online Options](../petz/interface/options-windows.md#online-options),
[Oddballz's](../oddballz/page-and-storage.md#reports-and-online-options)).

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
and limits; their names carry a `BUG-` code (see [Bug reports](#bug-reports)).
So does the calm window that opens for an error the game recovers from; its
reports carry an `ERR-` code (see the table in [Bug reports](#bug-reports) and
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

Petz’s **Web** menu opens Reframed, GitHub and Discord in a new browser tab or, in the installed desktop game, the system browser. Oddballz’s menu bar has the same Web menu, which takes no deployment keys: `menu.web` does not hide it ([the Oddballz menu bar](../oddballz/page-and-storage.md#the-chooser-and-the-oddballz-page)). The Carrying Case’s **Go To** menu keeps **www.petz.com** and **Petz Publisher** disabled in both builds. Deployments can still hide those rows using `goto.www_petz_com` and `goto.petz_publisher`.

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

The Adoption Center's rehoming button (a port addition, see
[Game interface](../petz/interface/rehoming-and-sharing.md#rehoming-a-pet)) always lets a player return a pet
for good. With `PETZ_REHOMING_ENABLED=true` the button opens **Petz Looking
for a Home**. Its **Rehome one of my Petz...** button opens the return dialog
with **Let another player adopt this pet**. Choosing a listed pet brings it out
of the Adoption Center's door for a visit and is adopted with Adopt Now or goes back
in. Off (the default), the button opens the return dialog at once, the check
box and the list do not exist, `/api/rehoming/pets` and its actions answer 404 and
the runtime configuration has no `rehoming` block. Restart the server and reload
open game pages after changing these settings.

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
  [`PETZ_GAME_CHOOSER=true`](#game-chooser): an ordinary link after Discord, of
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
[Oddballz's Welcome page](../oddballz/page-and-storage.md#the-welcome-page) only. Petz 5's Welcome page
shows Petz 5's files only. A change Oddballz players see gets a line in Oddballz's
folder. Petz 5 changes and changes to what both games share (the chooser, shared
windows) go to Petz 5's, with an Oddballz line as well when Oddballz players see them.

The server merges all files sharing a calendar date (existing `YYYY-MM-DD.json`
entries first, then pull request files in ascending numeric PR order) and serves
the combined entries at `/content/changelog.json`, newest date first.
That URL is a live response, not a file to maintain. There is no tracked aggregate
or pending file, and GitHub does not rewrite or commit notes. Both the engine
artifact and the production image include the dated files.

Each entry appears as `YYYY-MM-DD - Summary`, followed by its changes after their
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

## Bug reports

Help > Report a Bug... (port addition; [the dialog](../petz/interface/help-and-profile.md#help-menu))
makes a report with the crash report's content and the player's answers, and
sends it the crash report's way. There is no separate switch: Send report
appears only with `PETZ_CRASH_REPORTS_ENABLED=true` (on the report server the
player chose in Online Options, while sending is allowed there), the picture and saved-data
boxes only when `PETZ_CRASH_SCREENSHOT_ENABLED` and
`PETZ_CRASH_SAVED_DATA_ENABLED` are on as well, and the same POST
`/api/crash-reports` stores the report in `PETZ_CRASH_REPORTS_DIR` (see
[crash-report collection](#crash-report-collection)). The production server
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
| Scene > Disable Mosquito | `menu.scene.disable_mosquito` | `command.61224` |
| Scene > Disable Ship | `menu.scene.disable_ship` | `command.61225` |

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

| `PETZ_PUBLIC_URL` | Petz entry page (`/petz/`) |
| --- | --- |
| unset or empty (default) | `index.html` as it is, byte for byte: `og:image` is `/icons/icon-512.png` and there is no `og:url`. |
| `https://petz.example.com` | `<meta property="og:url" content="https://petz.example.com/petz/">` is added before `og:image`, and `og:image` becomes `https://petz.example.com/icons/icon-512.png`. A site-relative `twitter:image` would also become a full address. |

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
(`python -m unittest tests.petz.test_public_url`: 15 of 15 on Windows,
also with every read of game assets refused). Not verified: a real preview
fetcher (which tags each service requires), the Docker image, the hosted
workflow, and a deployment behind a CDN.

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
| `/oddballz/` and the files under it | 404 | The page of [Oddballz](../oddballz/page-and-storage.md#the-chooser-and-the-oddballz-page), the second game |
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
  `og:url` names `<address>/games/` and the Petz page names `<address>/petz/`.
- `/games` and `/oddballz` redirect to their slash-terminated routes when the chooser is on.
  `/petz5/` and `/petz/index.html` return 404.
- The chooser and the Oddballz page are files of `web/` outside the versioned
  release, like the diagnostics page: the browser keeps pages, scripts, style
  sheets and icons and revalidates them by ETag (`no-cache`); the Oddballz
  status file is `no-store`. The image already holds them, because it copies
  `web/` whole. It does not hold the Oddballz asset tree or its bundle.
- **The Oddballz bundle** (the playpen's art, written once on a checkout by
  `python -m tools.oddballz.assets bundle` into `build/resources/oddballz/bundle/`)
  is sent from that folder: `/api/oddballz/bundle/manifest.json`, revalidated by
  ETag (`no-cache`) in production, and `/api/oddballz/bundle/<SHA-256>.bin`, each
  file named by its content and kept by the browser for good (`immutable`).
  Nothing else of the folder is served. A server without the folder answers both
  as files that are not there, and the Oddballz page then says the art is not on
  this server. The image holds no bundle (its Dockerfile copies none), so this
  is the case for a server started from it.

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
only (`python -m unittest
tests.shared.test_game_chooser`; it reads `web/` only). The comparison of
every answer of both servers before and after is in
[Game chooser and the Oddballz page](../oddballz/testing/page-and-chooser.md#game-chooser-and-the-oddballz-page). Not verified: the
Docker image, the hosted workflow, a deployment behind the proxy and CDN.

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
limits. `PETZ_ASSETS_DIR` selects the read-only prepared assets; `PETZ_HTTP_PORT`
selects the default loopback HTTP port mapped to app port 8081. `PETZ_IMAGE`
defaults to `ghcr.io/petzreframed/reframed:main`; set it to a pinned image
when needed. Compose is image-only. To use a local build, first run
`docker build -t petz5reframed:local .` from the source checkout, then set
`PETZ_IMAGE=petz5reframed:local` and start without pulling or building.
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
