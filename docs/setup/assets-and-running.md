# Running the game and managing assets

[Documentation](../README.md) | [Set-up and deployment](README.md)

## Run on Windows

Requires Python 3.11 or newer (validated here with 3.11.9), and Node.js whenever the server has to build the
game's files from `resources/petz/` (the first start of a clone, and a start after the tree changed): the tree's pictures
are JPEG XL and its uncompressed sounds FLAC, which the build decodes through Node
([asset layout](../formats/asset-layout.md#pictures); validated with Node 26). Neither libjxl's tools nor the `flac` program
is needed to build or run: they are needed only to change the tree's pictures and sounds.
A fresh clone has the game's assets as named files in `resources/petz/`; the server
makes the files the game reads from them in `build/resources/petz/` at its first start (see
[Running from a fresh clone](#running-from-a-fresh-clone)). To take the assets
from an installation instead, or to refresh them, with the server stopped,
extract the installation and build:

```powershell
python -m tools.petz.assets extract --game-dir $env:PETZ_GAME_DIR
python -m tools.petz.assets build
```

Extract writes the tree in `resources/petz/` again, so edits made there are
replaced (see [Game assets as named files](../formats/asset-layout.md)).

`resources/petz/breeds/pigz/restored-rows.json` and `breeds/bunnyz/restored-rows.json` hold Petz 4's Pig and Bunny
life-stage names, icon and Bunny's COTTONGREY, restored from a Petz 4
installation (`server.petz.native_restored_breed_rows.extract_restored_breed_rows`);
the tree keeps them as a port addition.

`resources/petz/sounds/bunnyz/` contains 25 CC0 rabbit clips used when the pigs
and bunnies option is enabled. They are port assets, not installation imports,
and are pinned by `server/petz/native_bunny_sounds.py` rather than the import manifest.
The bundle carries them as Bunny.cat startup `port` WAV rows. Rebuild after
changing them. Keep [LICENSE.md](../../resources/petz/sounds/bunnyz/LICENSE.md)
with the files: it records the six sources, authors, original/preview formats,
digests and conversion windows. Five sources are lossy MP3 previews.

Then start from this project directory. No original installation path is needed:

```powershell
.\start.ps1
# Or, if PowerShell script execution is restricted:
python -m server.shared.server --port 8000
```

Open <http://127.0.0.1:8000/petz/> in Microsoft Edge, or open the game chooser at <http://127.0.0.1:8000/games/>.
Keep the terminal running.
Ctrl+C stops the server. It listens on loopback only.

Copy the whole project, **including the complete `resources` folder**, to
another folder or machine with Python 3.11+ and Node.js. Launch it the same way.
`--assets-dir PATH` selects another asset directory (the server builds it from `resources/petz/` when needed).
The game's files are made from `resources/petz/` in memory and each is checked against its record when it is first
read: a missing or modified file fails explicitly, and the server never falls back to the original installation.

For explicit original-file research only, `--game-dir PATH` (or
`.\start.ps1 -GamePath PATH`) still selects the old read-only installation mode.

The server serves the checked game modules in `web/`. `--release` serves
`build/web-release/` instead, which `tools/shared/build_release.py` generates from
`web/`. The server rebuilds it at startup when `web/` or the tool has changed,
and falls back to `web/` with a warning if a build pass no longer matches its
source. A running release server picks up edits to `web/` only after a restart.
`python -m tools.shared.build_release --check` reports whether the build is current.
`build/` is git-ignored, and tests always run against `web/`. Release mode is
opt-in because it is not yet measurably faster in Edge (see
[Release build](../petz/performance/release-build.md)).

The server answers every file of `web/petz/` (with the editor window's folder below it),
`web/shared/` and `web/vendor/` at the address of its own path, with the content type of its
extension (`web_files` and `CONTENT_TYPES` in `server/shared/server.py`). A new browser module is
served because it is in its folder, without a line of its own. A file whose extension has no
content type stops the server at start-up with the file's name, so a new kind of file is given
its type and a stray file in a served folder is seen. Pages, the site icons, the editable texts
and the browser test pages keep their own routes in the same table. The files of `web/games/`
and `web/oddballz/` are listed the same way and answered only with the game chooser on.
`test_the_route_table_is_listed_from_the_web_folders` in `tests/shared/test_game_chooser.py`
checks the listing.

### Running from a fresh clone

The repository tracks each game's assets as named files under `resources/`. A
clone runs Petz 5 with no import; its first server start builds `build/resources/petz/`
(a few minutes; it needs Node.js on the PATH for the tree's pictures and FLAC sounds):

```powershell
git clone https://github.com/PetzReframed/Reframed
cd Reframed
python -m server.shared.server --port 8000
```

To prepare Oddballz and Babyz locally beside Petz 5, build their bundles once
before starting the server (Babyz also uses the locked `node_modules` packages
for its stock-house build):

```powershell
npm ci --ignore-scripts
python -m tools.oddballz.assets bundle --include-food
python -m tools.babyz.assets build
```

| Tracked in Git | Contents | Why it is needed |
| --- | --- | --- |
| `resources/petz/` (all but `voice/`) | 322 MiB, 11,878 files | Petz 5's assets as named files ([asset layout](../formats/asset-layout.md)), its bitmaps as lossless JPEG XL (391 MiB when they were `.bmp` files); everything Petz 5 reads is built from them. |
| `resources/petz/voice/vosk/` and `resources/petz/voice/dictionary/` | 76 MB, 20 files | Voice commands with the Vosk engine, and the matcher's sound table. |
| `resources/oddballz/` | Oddballz named asset tree | Oddballz's playpen, creatures, toys and sounds; `tools.oddballz.assets bundle --include-food` builds `build/resources/oddballz/bundle/` from it ([Oddballz assets](../oddballz/scope-and-assets.md)). |
| `resources/babyz/` | Babyz named asset tree | Babyz's seven rooms, babies, clothes, toys and songs; `tools.babyz.assets build` builds `build/resources/babyz/house/` from it ([Babyz assets](../babyz/assets.md)). |

No tracked file is over 95 MB; the largest is a 9 MB sprite.

Built from `resources/petz/` into `build/resources/petz/`, not in Git (`python -m tools.petz.assets
build`; the server runs it at startup when they are missing or `resources/petz/`
changed since):

- `native-application/` (the bundle the game page loads),
  `help/petz5-help.json` (Help > Help...), the font packets
  `native-fonts.json`, `native-splash-fonts.json` and
  `native-application-fonts.json`, `voice-vocabulary.json` and
  `notices/bunny-sounds-LICENSE.md` (what the runtime export serves besides),
  and `build.json` (what the build made, from which tree). The game's own files
  (the modules, plain files and packets) are not written: the build, the server
  and the checks make them from `resources/petz/` in memory. Older builds
  also wrote them under `source/`; nothing reads that folder now, and it can be
  deleted.

Not in Git either:

- `build/resources/petz/audio/` and `build/resources/petz/textures/`: conversions that only the
  viewer and test pages use (`/api/sounds/`, `/api/textures/`). The game runs
  without them. `python -m tools.petz.assets build --media` makes them.
- `resources/petz/**/*.preview.png`: sprite pictures for viewing;
  `python -m tools.petz.assets previews` makes them.
- `resources/petz/imports/`: import records of the additional legacy files.
- The Moonshine speech engine (`resources/petz/voice/engine/`, `resources/petz/voice/model/`).
  Its decoder model is 109 MB, over GitHub's 100 MB file limit, and the
  engine cannot run without it. Run
  `python -m tools.petz.fetch_voice_engine --engine moonshine` to use the
  Moonshine ("any speech") option. Without it the Voice Commands panel offers
  Vosk only. Vosk and the dictionary need no fetch.
- A deployment's own `.env`: a clone runs with the default settings (see
  [deployment settings](deployment-settings.md)).
- `.claude/` and `.vscode/` (agent and editor settings) are ignored too.

### Named asset tree

`resources/petz/` holds the game's assets as named files: pictures, sounds, text and data in folders named for
what they are; a bitmap is a `.jxl` picture and an uncompressed sound a `.flac` file, each with a recipe in the
tree's JSON records that rebuilds its exact bytes. `python -m tools.petz.assets build` makes the game's files from it in memory, byte for byte, and from them
the application bundle and the other files the runtime serves in `build/resources/petz/`; `python -m tools.petz.assets verify
--game-dir PATH` compares the game's files with the installation. The server, the packager and the checks use
`build/resources/petz/`, or the directory `PETZ_ASSETS_DIR` names. See [Game assets as named files](../formats/asset-layout.md).

## What works

### Asset conversion policy

`.pet`, `.dog` and `.cat` must retain
original-game compatibility, including supported exports back to Petz 5. This
is the delivery requirement; the current partial readers and exporters do not
yet establish complete round-trip compatibility.

Any other asset may be converted to a modern format when it improves loading,
rendering, portability or maintainability. The existing audio and texture
conversions illustrate this policy. Internal engine
representations and platform code may also be modernized. Preserve the original
meaning and observable behavior: frame timing and order, dimensions, origins,
masks/palette semantics where used, script decisions, shared RNG progression
and persistent consequences. Compare conversions against original resources
and add regression checks for the behavior they support.

Keep source provenance and conversion versions with generated assets. Retain
the imported originals separately for verification, without requiring the
browser to consume obsolete container formats or reproduce Windows APIs.
Never overwrite the original installation or silently convert a user's
`.pet`, `.dog` or `.cat` file into an incompatible format.

### Runtime asset location requirement

All assets used by the finished games live under the project's `resources/`
folder (each game's named tree); the files the runtime reads are built from it into
`build/resources/`. Original installation/installer folders are import and research inputs,
not dependencies of the final deployed server. Imported source data and
browser-ready derivatives must be kept separate, with provenance and conversion
validation. Do not overwrite the original installation.

The default runtime uses only the named tree and the asset directory built from it (`build/resources/petz`). The game's
own files are made from the tree in memory, each checked against its record when it is first read
(`tools/petz/assets/source.py`, [asset layout](../formats/asset-layout.md#the-source-tree-read-in-memory)); no copy of them is kept
on disk. By their paths under `source/`:

- `Resource/**`: the installation's resource files byte for byte, at their
  relative paths, with all embedded data (including resources not yet
  implemented by the engine). Existing verified decoders read them.
- `scp-commands.bin`: command descriptors extracted as data.
  Original file offsets are preserved using zero padding; executable code is
  not retained or run.
- `texture-remap.bin`: two native 10-by-10 shade tables, 200 bytes
  of data, extracted only from the verified supplied executable revision.
- `palette-resources.bin`: the original `BMP/PALETTE` and
  `OUT/PAL` resources, with fixed source identity and per-payload checksums.
  Only resource data is retained, not executable code.
- `state-name-resources.bin`: verified original `STBL/1000`,
  `STBL/2000`, `STBL/3000` and `STBL/4000` data for pet, Mouse and global state
  machines, plus application `RT_STRING` resources, without executable code.
- `shell-media-resources.bin`: the three original shell menu
  `RT_BITMAP` resources, with source identity and per-resource checksums.
- `application-icon-resources.bin`: original application icon
  group 100 and its two image resources, with source and payload validation.
- `application-ui-resources.bin`: original menus 120/122/206,
  accelerator table 125, interface bitmaps and Adoption, warning, General
  Options, About, runaway, birth, Growing Up and Editor dialogs. Bundle v10
  contains forty verified resources; readers retain compatibility with
  versions 1–9. Editor templates are 252–272; original template 273 is absent.
- `application-splash-resources.bin`: original splash bitmaps
  501/502/503, dialog 174 and the three quote text files.
- `Petz5.hlp` and `Petz5.cnt`: the original help file and its contents file
  (the tree's `help/`).
- `manifest.json`: import version, per-file sizes, SHA-256 checksums,
  relative provenance and source-executable checksum for the descriptors (from the tree's records).

The packets (`*.bin`) come from `Petz 5.exe`'s resources and tables kept in the tree's `program/`, by the recipes
in `tools/petz/assets/packets.json`. In `build/resources/petz`:

- `help/petz5-help.json`: the help viewer's converted copy of the two help
  files (topics, contents, index, fonts and pictures), written by the build.
  See [Help menu](../petz/interface/help-and-profile.md#help-menu).
- `native-splash-fonts.json`: nine converted splash font profiles,
  rendered in the browser without runtime Windows font services.
- `audio/`: separate browser-ready PCM WAVs and their conversion manifest (`build --media`).
- `textures/`: original and normal-circle palette-remapped PNG swatches,
  with their conversion/provenance manifest (`build --media`).

Models, animations, scene images, scripts, palettes and sound-ID lookup all read
the game's files. They do not require the original directories. Other
browser-ready conversions should be added alongside `audio` and `textures`.
Preserving a resource does not mean its engine feature is implemented.

### Additional legacy clothing and toys

Additional containers use the same flat resource layout as the base game:

| File | Destination among the game's files (the tree keeps them in `resources/petz/toys/`, `resources/petz/clothes/`, `resources/petz/textures/`) |
| --- | --- |
| Clothing (`.clo`) | `Resource/Clothes/` |
| Toys (`.toy`) | `Resource/Toyz/` |
| Elf/Winter loose textures (`.bmp`) | `Resource/Downloaded_Textures/` |

Costume pack directories are unpacking conveniences; their clothing files go
directly into `Clothes`. The supplied Elf and Winter readmes explicitly place
`Downloaded_Textures` beside `Clothes`, not inside it. Pack instructions and
import/move records are retained separately under `resources/petz/imports/legacy-petz`.

With the server stopped, an explicit reviewed plan adds files to the tree:

```powershell
python -m server.petz.additional_assets --plan PATH_TO_PLAN.json
```

The version-1 JSON plan has a `files` array. Each row supplies an absolute
`source`, relative `destination`, expected `sha256` and `provenance`; containers
can also supply a unique namespaced `effective_id`. The importer checks the rows
against the game's files, adds them to the tree as legacy downloads and builds the
asset directory again, never replacing an existing file
([asset layout](../formats/asset-layout.md#adding-a-legacy-download)). It rejects byte duplicates and unresolved numeric ID collisions.
An internal-name collision requires `internal_identity_conflicts` listing every
existing conflicting name, destination and SHA-256, a written `variant_reason`
and a separate `effective_id`. The imported variant remains unsupported until
its gameplay adapter is verified. Source removal is a separate operation after
copy verification.
An effective ID records an import identity; it does not remap native gameplay IDs.

The legacy collection contains nine additional clothing items, twelve toys and
five loose textures. Thirty-eight excluded containers retain their existing
Petz 5 versions, including Cowboy Hat (installed as `Coyboy Hat.clo`). Roach
Motel is preserved separately because its original update interval and artwork
differ from Bug Barn. Dogbed, Exotic Seeds I, Vacuum, Skateboard and Snow Globe
reuse existing numeric IDs; their manifest entries record those conflicts.
All twelve legacy toys have `runtimeSupported: true` after both-runtime
interaction, source-defined refresh behavior and cleanup acceptance.
Their playable integration is required for completion; the [per-toy checklist](../petz/world/toy-families.md#earlier-game-toys) tracks the exact
files, conflicts and compatibility boundaries.

Legacy FLH/FLM frame decoding preserves origins, names, flags and source bytes.
Bottom-up scanlines and transparency index 253 agree with 624 legacy frames
across 39 independently decoded stock SPR equivalents. All 1,834 frames in
the imported containers validate, including 1,658 toy frames. Clothing definitions decode for both species,
including their supplied textures. The nine legacy garments are published and
wearable in the Salon (`runtimeSupported: true`); see
[Earlier-game garments](../petz/world/toys.md#earlier-game-garments). Importing or decoding
other files does not establish playable support.

### Original cursor resources

The game's files hold the 98 original cursor groups, masks and hotspots as
verified resource data (`cursor-resources.bin`). It does not retain executable
sections. Runtime cursor loading uses only this project-local data; missing or
modified cursor resources fail explicitly, without reading the installation.

`/api/ui/cursor` exposes the verified manifest and
`/api/ui/cursor/<frame>` serves each decoded PNG. The browser preloads these
images and uses the original hotspot coordinates for native cursor commands
(see [game runtime](../petz/engine/shell-and-actor-updates.md#native-shell-and-actor-update-ownership)).

### Original application icon

The game's files hold application icon group 100 and its two images as verified
resource data (`application-icon-resources.bin`).
`/api/native-application-icon-sources` serves only this fixed resource set.
The browser validates the source and payload hashes, creates the shared native
icon owner, and preserves the original image and transparency mask. Missing or
modified resources fail explicitly.

They also hold application menu 120, accelerator table 125 and bitmap 507 (`application-ui-resources.bin`).
`/api/native-application-ui-sources` serves the verified resource payloads.
The current UI bundle is v22 (76 resources), adding original dialog 215 for
More Home/Travel/Custom Scenes: 212 bytes at file offset 8328880, SHA-256
`02c2c00d613fb5d53204dad88f5044ef9244d810eadb5e962f7dbc62961a84ec`.
Its unsorted variable-height owner-drawn list is preserved. Earlier UI bundle
versions remain readable, including v21's Editor Browse template 250; they do
not contain dialog 215. The picker requires v22 in both resource deliveries.
See [the native picker path](../petz/world/scene-travel.md#scene-travel-go-to-1) for implemented
behavior and the tested OS work-area fixture boundary.
The prepared Application startup bundle embeds its own UI packet. After a
change to that packet or its decoder, build the asset directory again before testing the game page:

```powershell
.\.venv\Scripts\python.exe -m tools.petz.assets build
```

The standalone UI file and the startup packet must both contain dialog 180 for
the runaway notification. A missing template produces the original failed
DialogBox result; native runaway handling still proceeds with the file move.
The browser menu, accelerator and monochrome-bitmap owners read those original
bytes.

The game's files also hold the splash graphics, dialog and quote files (`application-splash-resources.bin`).
`/api/native-application-splash-sources` serves those verified payloads;
`/api/native-application-splash-fonts` reads the converted font packet. The
browser splash renders the original mode bitmap and quote/progress updates.

### Site icon

The browser tab icon and the project logo are the red and blue paw print of the
original Petz 5 icon, without its number and with the pad drawn whole, centred in
a raised yellow frame with rounded corners and nothing behind the paw. They are
project artwork kept in `web/icons` and drawn by `tools/petz/make_site_icons.py`, which
holds the 28x28 paw as a pixel map in the 16-colour VGA palette; run
`python tools/petz/make_site_icons.py web/icons` to regenerate every file.

The other games' icons are their programs' own icons in the same frame, so the game
chooser shows one family of icons. `tools/oddballz/make_site_icons.py` writes
`web/oddballz/icons/` from the icon of `ODDBALLZ.EXE` in the Oddballz asset tree
([Oddballz icons](../oddballz/page-and-dialogs.md)). `tools/babyz/make_site_icons.py`
writes `web/babyz/icons/` from the icon of `Babyz.exe` (32 by 32 pixels, 256 colours,
the program's first icon group) in the installation `BABYZ_GAME_DIR` names, or
`--game-dir`; without either it stops and names the variable. Both use the frame's
function of the Petz tool, drawn 44 pixels wide around the icon's 32 pixels, and keep
the icon's own pixels: `icon-192.png` and `icon-512.png` hold it framed, four and
eleven times as large, and `icon-32.png` and `favicon.ico` hold it alone, since 32
pixels leave no room for the frame. The icons are separate from the [Babyz asset tree](../babyz/assets.md).
The chooser's route table (`CHOOSER_STATIC` in
`server/shared/server.py`) serves `web/babyz/icons/` with the chooser on, from the
`web/` folder the image holds whole.

| File | Use |
| --- | --- |
| `favicon.ico` (16, 32 and 48 pixel pictures), `favicon-16.png`, `favicon-32.png` | Tab icon, linked from `web/petz/index.html`; transparent. The 32-pixel picture is the paw at its own size in a one-pixel frame; the 16-pixel one is the paw at half size. |
| `icon-192.png` | Home-screen icon (`apple-touch-icon`). |
| `icon-96.png` | The full icon (40x40) at twice its size, transparent: the face of the page's start button (`.run-icon` in `web/petz/style.css`). |
| `icon-512.png` | The full icon at 512 pixels, transparent: the picture of the link preview (below). |
| `icon-48.png` | The full icon at another exact pixel multiple, transparent; not served. |
| `logo-512-teal.png`, `logo-512-dark.png`, `logo-512-navy.png` | The logo on an opaque background with room for a round crop (for example a Discord server icon); not served. |

`/favicon.ico`, the three linked pictures and `icon-96.png` are STATIC routes of `server/shared/server.py`.
The production server serves them with `Cache-Control: no-cache` and an ETag, as it
does the engine files, so a changed icon appears at the next load.

The start button of the page (the button named Run, shown before a game starts) shows the icon in
place of the word. The word is still the button's text, hidden by the style sheet, so the button
keeps its name for screen readers and as its tooltip. The button is drawn as a raised key that lifts
under the pointer and goes down when pressed; while it asks to start the audio it shows its text again.

**Link preview.** Each public page carries a description and Open Graph tags (`og:title`, `og:description`,
`og:site_name`, `og:image`, `twitter:card` = `summary`, `theme-color`), so a chat or social site that is given its
address shows its name, a sentence about it and its 512-pixel icon: `/icons/icon-512.png` on `/petz/`, `/games/` and
`/petz/diagnostics.html`, `/oddballz/icons/icon-512.png` on `/oddballz/`, `/babyz/icons/icon-512.png` on `/babyz/`,
`/petz/player/icon-512.png` on `/tools/petz-player/` and `/petz/image/icon-512.png` on `/tools/image-maker/`. The
picture is named by a path on the same site, which the server answers like the other icons; a site that only accepts a
full address for the picture shows the name and the sentence without it. A deployment that sets `PETZ_PUBLIC_URL` to
its public address is sent each public page with `og:url` and the picture as a full address
([Public address for the link preview](deployment-menus-and-routes.md#public-address-for-the-link-preview)).

### Original application palette

The game's files include the original application palette resources (`palette-resources.bin`).
`/api/native-palette-sources` serves only these two verified resources, with no
query parameters or caller-selected paths. The browser validates their original
identities, lengths and hashes before exposing synchronous source access.
Missing resources produce an explicit error;
there is no fallback to the installation or an arbitrary breed palette.

### Original startup state names

The game's files include all four original state-name tables (`state-name-resources.bin`).
`/api/native-state-name-sources` serves the fixed, verified resources. It accepts
no query parameters or caller-selected paths. Browser acquisition verifies source
identity, lengths and hashes before supplying synchronous resource lookup and
owned resource leases to the native numeric-ID/XMemory loader. Version 3 adds
the Mouse tables; versions 1/2 remain readable. Requesting missing state-name
data produces an explicit upgrade error.

### Original shell menu bitmaps

The game's files include the three original menu bitmaps (`shell-media-resources.bin`: 702 bytes of bitmap
resource data plus the provenance header). The fixed
`/api/native-shell-media-sources` endpoint serves these resources.
Browser acquisition verifies the original executable identity
and each bitmap's length and hash. Missing or modified resources fail explicitly.

The packets were first written from the installation by the importers of `server.petz.import_assets` (since removed);
`python -m tools.petz.assets extract` now makes them from the installation in memory to derive their recipes
([asset layout](../formats/asset-layout.md#packets-made-from-program)). The supplied installation produced **531 resource files
plus two metadata files**, **4,364 PCM WAVs**, and **285 texture PNGs** (about **526 MiB** of payloads in total).
Every copied resource checksum matched its source. Project-only validation
(`tests/petz/test_import_assets.py` with `PETZ_ASSETS_DIR`, file reads outside the asset directory, the tree,
`tools/petz/assets` and the temporary folder denied) covers all 32 breeds,
16 scenes, 938 animations / 29,497 frames, 34 SCP resources / 16,021 scripts,
and breed-specific sound lookup. Browser regression tests also pass using the
default project-local server. This verifies asset independence, not a complete
reimplementation of the game.

The game's manifest is version 2. Texture-table extraction rejects unverified executable revisions rather than
using guessed offsets. No Windows executable is needed at run time.

### Converted native fonts

The native Adoption scene tests use converted glyphs and measurements from the
original Windows font requests. Convert the four original sizes and four
weight/italic combinations on Windows:

```powershell
.\.venv\Scripts\python.exe -m server.petz.native_font_resources --full --banner --output local/fonts/native-fonts.json
```

The tree keeps the converted fonts in `resources/petz/fonts/` (one file per font): with all three
packets in one folder, `python -m tools.petz.assets fonts --packets local/fonts` takes them in
and `python -m tools.petz.assets build` makes the game's files
([Fonts](../formats/asset-layout.md#fonts) lists the three commands).

The converter records the fonts an English Windows selects, code page 1252,
glyph extents and the measured color-dependent smoothing table: every font is
selected with ANSI_CHARSET and byte n is drawn as its Windows-1252 character,
whatever the converting machine's ANSI code page (on a Windows of another
locale the raster faces come from the Western font files, loaded for the
converter's own process). It reads
installed fonts and writes data; it does not copy system font files. Omitting
`--full` converts only the two bold profiles currently reached by Adoption labels.
`--banner` adds style-zero heights 24 through 12 used by native Banner fitting,
including its Times New Roman to MS Sans Serif transition at height 16. All
13 profiles have Windows GDI extent and pixel-oracle coverage. Other native
negative-size requests require an explicit `--negative-size`.

Keep `native-fonts.json` with the asset bundle. `/api/native-font-resources`
serves this fixed file without query parameters or runtime Windows calls;
`--assets-dir` selects its bundle directory along with the other assets.
Complex text shaping, tabs, mnemonic underlines and indexed text drawing remain
explicit dependencies.

### Load on demand (rooms)

`web/petz/native-asset-store.js` holds the plan for loading the game's rooms on demand: a room's byte files (its
`Area/<room>.env` and the `Petz 5 Rez.dll#<segment>` files of its host and mini-game, read from the manifest's
`refers`) are the only files that may arrive after a start; every other byte file is the start set. `PETZ_ASSET_DELIVERY`
selects the delivery ([deployment settings](deployment-settings.md)):

- `all`: the page and the worker load every byte file before the game is made. A room's file that travels as a
  JPEG XL form is only downloaded then and rebuilt when the room is first entered, through the gate described for
  `rooms` (the store has mode `all`, without the background download; [shipped pictures](../formats/jpeg-xl-pictures.md#shipped-pictures)).
- `rooms`: the start loads the start set and the Family Room (the game's own fallback room) and then, before Oberon
  initialize, the room named by the saved option "Oberon's Area" (a name that is no room of the game is a custom
  playscene, an Area of the Editor's module). Every other room is loaded in the update that builds it:
  `transitionOrPauseTask` in `web/petz/native-world-update.js` yields an `assets` task intent before the old room is left,
  and the task driver answers it with the world held (messages and input held, the native stack suspended, nothing
  replayed) and the tick clock standing still (`gameSpeed.freeze`/`thaw`), so the update goes on with the tick it
  started with. A player without pets is moved to the Adoption Center by the first update, which is such a room
  change. The registry rows and the filesystem file of a room that is not loaded are deferred: reading one throws,
  so the game cannot have used a byte it did not have. See [waiting for a room](#waiting-for-a-room).
- `shadow`: the load of `all`. The store also keeps the ledger a rooms-on-demand session would have (the start set, the
  Family Room, the room named by the saved option "Oberon's Area", and each room from the update that builds it,
  `transitionOrPauseTask` in `web/petz/native-world-update.js`) and observes every native read: the registry's
  SizeofResource/LoadResource rows, `fopen` and the ifstream service of the runtime filesystem. A read of a room's
  row or file outside the ledger is kept in `runtime.owners.assets.diagnostics().violations` with the update, the
  room and the call stack; the game goes on with the real bytes. It is a testing aid.

`?assets=all` on the page address loads everything before the start for that visit, whatever the deployment
delivers. A bundle without the head rows described below, or one whose plan cannot be deferred, is loaded whole.

#### Waiting for a room

While a room's files travel, the loading line under the game reads "Loading <room>… n%" and the world is held
before the old room is left, so nothing is half built; when the files are there it reads "Building <room>…" as for
any room change, and goes after the new room's first update. When a transfer fails the line reads "Waiting for the
connection to load <room>…" and the store tries again after 2 seconds, then up to 30 seconds apart, at once when the
browser reports a connection again, for as long as the page lives. The game is not stopped: the same update goes on
when the files arrive, and a reload meanwhile starts the game from its saved state as at any other moment. When the
server answers 404, 410 or 422 for a file the manifest names, a later release has replaced it: the line reads "The
game was updated - reload this page." (the store keeps trying, should the file come back). A file whose cached copy
is damaged is fetched again by the loader.

After the start the other rooms' files are fetched in the background into the loader's cache (CacheStorage), not
into memory: one file at a time, the room last asked for first, no transfer started while a room wait is on, a
failed one tried again 5 seconds to 5 minutes later, a file the server no longer has left out. A later room change
then reads its files from the device. `PETZ_ASSET_BACKGROUND` supplies the default. A browser requesting reduced data use (`navigator.connection.saveData`) starts with background downloads off unless the player has already chosen a preference.

In rooms mode, **General Options → Room downloads** shows the number of resource bytes available this session, including startup data and room files verified in the browser cache. Players can change the background preference or choose **Download remaining rooms**. The window has no OK button: closing it by its X, Escape or Enter saves a changed preference in `petz-port.asset-background`. Cancel restores the preference from when the dialog opened. Files already downloaded remain available. If the browser times out checking its cache, select **Download remaining rooms** to check again. Turning background downloads back on also retries the check. The game keeps earlier verified files and ignores late replies from the timed-out check.

Background downloads count a room file as stored after a verified cache hit or successful cache write. If the browser refuses a write because storage is full, the current pass stops. Downloading again in the same session avoids another background request to that full cache. Entering the room can still use an in-flight download or fetch the file on demand. Raw files and JPEG XL forms both have tests for a full cache during an active room visit and before a later visit.

Switching off background downloads releases an optional retry timer and its online listener. It also lets the background queue stop while a room is loading. A one-time **Download remaining rooms** request keeps retrying. If separate prefetch callers share a JPEG XL transfer and one requests that the form stay in memory, that request lasts for the shared transfer. A full cache can still leave the form available for its next foreground load.

The initial cache scan allows 60 seconds for each cache open or file lookup. If either stalls, foreground travel still loads the requested room. Closing the game settles the background queue immediately, even if the browser later returns a verified file or rejects the cache request. The 13 focused room-cache checks passed, including all four combinations of open or lookup with Close or timeout. The timeout cases also entered the Kitchen through the ordinary room gate.

A session keeps the manifest it started with. Byte files are named by their content, so a release only removes the
files it changed; the server does not keep a replaced file for sessions that started before the release.

#### What a room wait leaves unchanged

A session with rooms on demand runs the same updates as the same session with everything loaded first: the same
tick values, random draws, display and actor memory after every update, byte for byte
(`tests/petz/check_browser_asset_delivery_equivalence.py`, [testing](../petz/testing/startup-and-loading.md#load-on-demand-rooms)). The wait holds the
world between two statements of one update and stops the tick clock; calendar time stays real, as it does on a
slower computer.

The byte-for-byte result needs pointer numbering not to depend on when port bookkeeping runs. The heap numbers a
pointer the first time it is stored (`web/shared/native-runtime-memory.js`), and the refresh checkpoint
([room inventory across browser refresh](../petz/interface/file-storage.md#room-inventory-across-browser-refresh)) runs the original
Host save in place on a real-time cadence, numbering its own scratch vectors and automatic frame: 176 numbers for a
first capture, a few for a later one. A room wait shifts that cadence. A capture therefore runs inside the heap's
`scratchTokens`, which hands the numbers issued inside it back to the counter when none of them names anything
that still lives at its end, and compares pointers with `nativeRuntimePointerKey`, which issues none. Pointers the
game stores afterwards are numbered as if the capture had not run. In real play pointer numbers still depend on
other real-time work that runs native code (paint messages, input, the pet autosave), with every delivery alike;
the numbers are the port's stand-in for heap addresses, which the original did not control either.

A room file that is not loaded has no bytes in the runtime filesystem, only its head: the first 64 bytes, which
UserAreaFindFiles::Accept `4bb290` reads of every `Resource\Area\*.env` to tell saved playscenes from room modules
(the builder's `<container>|FILE|HEAD` rows). Its ifstream input reads inside the head and stops past it; `fopen`
(and so CreateFile and the CRT reads) and the port's `fileBytes` refuse it; FindFirstFile and stat list it with its
size. In shadow mode the same accessors report to the store through `filesystem.guardAssetFiles`.

Head rows: the bundle builder (`server/petz/native_application_bundle.py`, `head_rows`) publishes a second copy of the rows
every start reads of every room (its surface map, its sound and event lists, its Go To icon; the Salon's closet
buttons, the Editor's icons; the text lists of the planned Petz 5 Rez segments) as `files` rows named
`C:/Petz/Resource/@heads/<container, '>' for '/'>|TYPE|NAME`. They share one byte file, `@heads` (868,417 bytes for
63 rows), so a start that leaves a room out still has them; the rows themselves stay in their own files, which do not
change. The browser never mounts these rows as files (`takeNativeAssetHeads`, and the mount in
`web/petz/browser-native-application.js`).

### Native application resource bundle

The bundle is format `petz-native-application-v2`: resource
bytes travel in one byte file per module instead of one byte table cut into
50 MiB parts, so a changed module re-sends that module, not the table. What the
runtime receives is unchanged: the same packets, strings and resource bytes
(`tests/petz/test_native_application_bundle_equivalence.py` walks a v1 and a v2
bundle side by side; 26,146 byte references of the full bundle are identical).

- `manifest.json` lists `strings`, the keyed packet `entries` and
  `"bytes": {"size": <total>, "files": [{"name", "file", "size", "sha256"}, ...]}`.
  Every file is named by its SHA-256 (`<sha256>.json`, `<sha256>.bin`).
- A byte file holds one module: each room (`Area/<room>.env`), each breed
  (`Catz/<breed>.cat`, `Dogz/<breed>.dog`) and each toy or garment of at least
  256 KiB (`Toyz/<toy>.toy`, `Clothes/<garment>.clo`) is its own file, the
  shipped module byte for byte. Toys and garments under 256 KiB share their
  folder's file (`Toyz`, `Clothes`): they are 286 of the 430 modules, and a
  browser pays a round trip and a cache entry per file. The resources taken
  from a module that is not shipped whole are joined in a file named after it
  (the species and sound DLLs), or in several files, "segments", when the
  delivery plan says so: `Petz 5 Rez.dll#core` and one segment per mini-game
  or scene-host packet (`Petz 5 Rez.dll#miniGames`, `#obstacleCourse`,
  `#hauntedMansion`, ...), so that a later start need not fetch the art of
  every mini-game. A row is stored once, in the segment the plan names for
  the row, else for the first packet that refers to it (`DELIVERY` in
  `server/petz/native_application_bundle.py`). Loose files share one file
  per folder (`Songz`, `Playscene Editor`, ...); bytes that belong to no module
  file (converted legacy sprites, the port's own sounds) are in `@<packet key>`.
- For loading on demand the manifest also lists `modules` (every shipped
  module by its path under `Resource/`: its byte file, offset, size and
  SHA-256) and, in each packet entry, `refers` (the byte files that packet
  refers into).
- A packet refers to resource bytes as `{"$nativeBytes": [name, offset, size]}`:
  a range of the named byte file. A resource that lies inside a shipped module
  is a range of that module's file, so the 18.7 MB of breed resources that the
  earlier bundle carried twice (inside the `.cat`/`.dog` file and again beside
  it) travel once. A fourth element `1` says the builder checked that the
  SHA-256 of those bytes is the `sha256` written beside the reference; readers
  that expect that same digest (the fixed resource providers and the breed
  startup reader) then skip their own SHA-256 of the array.
- Byte files never share bytes with each other: a change inside one module
  changes that module's byte file, the packets that refer into it and the
  manifest, nothing else. (Sharing identical resources between byte files
  would save 4.4 MB, 1.1%, and make one module's file depend on another's.)
- The loader fetches the strings and packets first, then the byte files four
  at a time, large and small ones in turn with a 48 MiB admission budget, checks
  each file's size and SHA-256, cuts it into the arrays the packets name and
  lets it go; the array of a whole module is the downloaded file itself. The
  loading line counts real files and bytes of all transfers together. The budget
  counts both a JPEG XL packet and its reconstructed file because they coexist
  during decoding. A file larger than the budget may run alone. Resident assets
  and codec scratch memory are outside this transfer budget.
- Equal resources of different modules are one array in the runtime, as they
  were one range of the earlier table: the loader knows a marked reference by
  its content (the `sha256` beside it and its size), any other by its range of
  its file. Readers keep what they decode per array; with range keys alone
  the runtime would receive 7,568 arrays (621.9 MB) instead of 6,930
  (609.4 MB).
- The loader can also be used in steps (`openNativeApplicationBundle` in
  `web/petz/native-application-loader.js`): opening reads the manifest, the strings
  and every packet; `loadModules(names)` fetches byte files by name, each once
  however often it is asked for, verified and cached; `present(name)` answers
  synchronously; `payload({partial: true})` leaves references into absent
  files as they are and `attach(value)` restores them once their files have
  arrived (`loadModules(names, {onProgress})` also reports that load's own
  file and byte counts). `loadNativeApplicationPayload` is those calls with
  every file, which is what the game does: nothing loads later than
  before. An open
  bundle holds an array only until every reference to it has been restored.
  At a start the application gives each packet up as its reader runs, and a
  resource provider takes the arrays that packet alone refers to instead of
  copying them (about 290 MB that a start used to hold twice for a moment);
  `discard(value)` turns the references under `value` into null for good
  (a file's row that will never be attached), `prefetch(names)` fetches and
  verifies byte files into the loader's cache without cutting their arrays,
  and `sizes()` answers what each file weighs on the wire for this browser
  (`{coding, files}` from the production server's
  `/api/native-application/sizes.json`, or null where the server has no
  compression sidecars: the manifest lists raw sizes only, because the
  sidecars are made after it and are bound to its SHA-256).
- A manifest of the earlier format (`petz-native-application-v1`, `bytes.parts`
  or one `bytes` file) still loads: a server whose asset directory was built
  before this change keeps working until `python -m tools.petz.assets build` runs.
- `python -m tools.petz.assets build` makes the bundle; the server never rebuilds it
  for a code change.
- A byte file that holds pictures of the game is written only as its JPEG XL
  form: the file without the pictures' bytes and each picture as a JPEG XL
  package made from the asset tree. The build writes it in place of the file
  (`build/resources/petz` holds no plain copy, so the development server sends what the
  image sends) and checks it by rebuilding it in Node; its row is `{"name",
  "size", "sha256", "jxl": {"file", "size", "sha256"}}`, the size and SHA-256 of
  the byte file it rebuilds and no `file`. The loader fetches and keeps the form
  and rebuilds the byte file from it in memory when the game needs it, admitted
  by the file's size and SHA-256 as a fetched file is; a form that does not
  rebuild its file fails the load with an error naming the file, as there is no
  plain copy ([JPEG XL pictures](../formats/jpeg-xl-pictures.md#shipped-pictures)).

Sizes, request counts, start times, update costs and what a returning player
downloads once are in [Bundle v2 delivery](../petz/testing/startup-and-loading.md#bundle-v2-delivery); caching and
compression on the production server are in
[Loading and refresh caching](docker.md#loading-and-refresh-caching).

The paragraphs below record the earlier formats and their measurements.

The published bundle reuses verified resource subranges inside
complete ENV/TOY/CLO files. The exporter checks canonical base64, full-file and
resource sizes/hashes, bounds and exact bytes before emitting an existing
`$nativeBytes` reference. Invalid, conflicting or derived metadata falls back
to ordinary compaction. The loader/manifest format and private resource-copy
semantics remain unchanged; this is transport deduplication, not deferred loading.

The joined byte table falls from 635,699,126 to 403,019,158 bytes. The manifest
and all referenced uncompressed packets, strings and parts fall from
652,367,809 to 419,712,778 bytes: 232,655,031 bytes (35.663%) less. This is not
an HTTP-compressed size, runtime heap reduction or FPS claim. Exact raw
reconstruction and separate browser gates are documented under
[verified subrange transport](../petz/testing/startup-and-loading.md#verified-subrange-bundle-transport).
Publication validates all content-addressed files before swapping the manifest
last; previous files remain available. The current manifest SHA-256 is
`a8dc0c4236e8db3ebe7a772063f96eabcb9a169e0e319de86d0d94d489a49ded`.

The native Application composition consumes preloaded resources. Prepare its
combined gameplay, Banner and splash font data once on Windows, then package
the imported assets:

```powershell
.\.venv\Scripts\python.exe -m server.petz.native_font_resources --full --banner --splash --system --default-gui --goto-dialog-exe "$env:PETZ_GAME_DIR\Petz 5.exe" --output local/fonts/native-application-fonts.json
.\.venv\Scripts\python.exe -m tools.petz.assets fonts --packets local/fonts
.\.venv\Scripts\python.exe -m tools.petz.assets build
```

The application font packet includes the measured SYSTEM_FONT (stock 13),
DEFAULT_GUI_FONT (stock 17) and the font USER32 selects for the original
More Scenes dialog. `--goto-dialog-exe` reads the verified dialog template;
it creates and destroys a hidden native dialog to obtain the control font,
without running the game executable. The converted data records the template,
selected LOGFONT (with ANSI_CHARSET) and 96-DPI measurement. Browser painting selects that exact
control font and restores the previous font before releasing its DC.

Stock 17 supports the picker's text measurements. Its smoothed overlapping
glyphs require run-level rasterization, so drawing with that stock font remains
an explicit unsupported operation. The picker draws with its separately
converted control font. Windows comparisons cover its required measurements,
vertical-centering return values and text pixels.

The bundle includes all installed breed definitions by default. Repeated
`--breed ID` arguments select a bounded catalog for regression work. The
packager reads the game's files (made from the tree, `--tree DIR`, default `resources/petz/`) and converted fonts; it
makes no Windows calls and performs no gameplay simulation. `--assets-dir PATH` selects the asset directory
it writes into. This prepares resources; it does not establish complete
playable coverage for every included breed or object.

Generated files live under `build/resources/petz/native-application`, made by
`python -m tools.petz.assets build` and not tracked in Git. In format v1 the
byte table was published in consecutive parts of at most 50 MiB, listed as
`"bytes": {"size": <total>, "parts": [{"file", "size", "sha256"}, ...]}`, with
`$nativeBytes` offsets indexing the parts joined in order; the loader still
reads such a manifest, and one with a single `bytes` file. The server exposes its
manifest and immutable resource packets at `/api/native-application/` without
rebuilding them per request. Resource bytes that packets would otherwise
carry as base64 text travel once in a raw byte table (`<sha256>.bin` parts). The
browser verifies packet and byte-table sizes and SHA-256 checksums and
restores shared resource strings and bytes before constructing native owners;
each resource keeps its own SHA-256 check. The complete 32-breed bundle
currently transfers about 448 MB (447,851,177 bytes when South Seas and the
Salon's Wood Cat Brush had been added), including
the Kitchen, Arabia, Back Yard, AsianTemple, Fantasy Castle, Beach, Haunted
Mansion, Salon and South Seas scene modules
(South Seas adds about 19.6 MB: its 10.2 MB module file and its 10.1 MB data
packet; its six host garments about 0.1 MB; DoubloonA..C, the Coconut and the
Pirate Skull about 1.1 MB in the Family Room toy packet and `files`; the three
message bottles about 0.75 MB in the adoption-toy packet and `files`)
(the Haunted Box adds about 7.5 MB: its 3.8 MB module file and 3.7 MB of data
resources in the Enchanted Box packet)
(the Haunted Mansion adds about 9.3 MB: its 3.6 MB module file and its 5.7 MB
data packet with the four clock strips and MrBonez from `Petz 5 Rez.dll`)
(the Beach adds about 31 MB: its 15.5 MB module file and its 15.3 MB data
packet; the Cat and Paw Night Lights add about 0.29 MB and the four shells
about 0.6 MB to the toy packet; the Red Boomerang and Hermit Crab add about
0.81 MB: 0.34 MB of data in the adoption-toy packet and their 0.47 MB module
files)
(AsianTemple alone adds about 37 MB: its module file and its 19.6 MB data
packet; the Fantasy Castle adds 20.6 MB: its 10.1 MB module file and its
10.6 MB data packet with the two knight strips, of which the never-shown
2.4 MB night backdrop and about 35 KB of host files are unused), Arabia's host garments, its themed toys (the Genie Lamp and the
1.4 MB Nest Bed) and the six gem modules.
Deduplication removes about 470 MB of repeated resource text. Rerun the
packager after updating the code; a bundle prepared before the byte table
still loads, only more slowly.

Publication replaces the manifest only after its packets exist. `python -m
tools.petz.assets build` then removes the packets the new manifest no longer lists,
so a page still loading the previous bundle may need a reload.
With the earlier parts, split at fixed byte offsets, a rebuild that added or
removed resource bytes changed every later part; with one byte file per
module it changes that module's file.
Conversion and preparation happen before deployment; simulation, rendering,
audio and input belong to the browser runtime.

## Bugs

- [New source modules unavailable until restart](bugs/port/new-source-modules-unavailable.md)
