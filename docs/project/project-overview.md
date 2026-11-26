# Reframed

[Documentation](../README.md) | [Project](README.md)

Reframed rebuilds classic virtual pet games for modern browsers, each from its original program and files. This page
says which games the project holds and the compatibility target of each, how to run them and how the code repository
is organised.

## The games

The project holds two games so far, **Petz 5** and **Oddballz** (PF.Magic, 1996), each a port of its original
program. One site serves Petz 5 at `/petz/`, Oddballz at `/oddballz/` and a game chooser at `/games/`. The chooser
and Oddballz are served while the deployment setting `PETZ_GAME_CHOOSER` is on, as it is by
default ([game chooser](../setup/deployment-settings.md#game-chooser)). What both games use is one implementation,
described in the top-level folders of this documentation: the page around the game and its windows, Local Files,
backup and restore, the Picture Gallery and browser storage. More games of the same family, such as PF.Magic's Babyz,
may be added later, each with folders of its own beside these in the code and in this documentation.

### Petz 5

The compatibility target covers the original game's pet behavior,
personality and learning, life simulation, breeding, movement, interactions,
toys, clothing, scenes, hosts, mini-games, rendering, animation, sound and saved
pet identity. Original rules and quirks are preserved, with confirmed
original-game defects tracked in the [bug-fix record](../petz/original-game/README.md#bugs-of-the-original-game).

Quality-of-life changes apply to the interface and running the game: modern
display support, accessible contained menus, local file management, backups and
optional runtime controls. They must not silently change the underlying gameplay.

`.pet`, `.dog` and `.cat` files must remain compatible with the original game.
Other assets may be converted to modern formats, and the
implementation may be modernized while preserving original behavior. See the
[asset conversion policy](../setup/assets-and-running.md#asset-conversion-policy).

**Development status:** the game page runs the native Application
reconstructed from the original executable; complete gameplay integration
remains in progress. See the
[implementation status](implementation-status.md) for supported behavior
and limitations, and the [completion plan](completion-plan.md) for remaining work.
Petz 5's own pages are listed in [Petz 5](../petz/README.md).

### Oddballz

The compatibility target is the full retail game with all seven creatures, and the six eggs that were offered as
downloads; roaming the whole desktop, the screen saver and the Starter Kit maker are outside it
([scope](../oddballz/scope-and-assets.md#scope)). The original program is read, never run, and the game's named asset
tree rebuilds the retail disk and the six eggs byte for byte. The state of each part and the limits of what was
verified are in [Oddballz: state of the work and verification limits](../oddballz/milestones-and-limits.md); the
game's own pages are listed in [Oddballz](../oddballz/README.md).

## Run locally

Requires **Python 3.11+**, **Node.js** (the development server makes Petz 5's files from its asset tree and
decodes its JPEG XL pictures with the game's own decoder) and Microsoft Edge for the currently validated browser
configuration. The application does not need Docker or the games' original Windows programs at runtime.

Each game's assets are tracked in Git as named files (`resources/petz/`, `resources/oddballz/`), so a fresh clone
needs no import (see [Running from a fresh clone](../setup/assets-and-running.md#running-from-a-fresh-clone)). To take
Petz 5's again from your own installation (this replaces edits made in `resources/petz/`; the original installation
is not modified):

```powershell
python -m tools.petz.assets extract --game-dir $env:PETZ_GAME_DIR
```

Start the server:

```powershell
python -m server.shared.server --port 8000
```

Open <http://127.0.0.1:8000/games/> to choose a game, <http://127.0.0.1:8000/petz/> for Petz 5 or
<http://127.0.0.1:8000/oddballz/> for Oddballz. Oddballz needs its bundle built first with `python -m tools.oddballz.assets bundle --include-food`
([Playing it](../oddballz/scope-and-assets.md#playing-it)). Keep the terminal running; Ctrl+C stops the server.
The server listens on loopback only and must not be exposed directly to the internet.
On Windows, `.\start.ps1` is an alternative launcher.

The complete `assets` directory must accompany a relocated installation of this
project. Once imported, the normal runtime reads that bundle rather than the
original game directory. See [asset setup and portability](../setup/assets-and-running.md)
for verification, upgrades and alternate asset locations.

## Project structure

A folder that holds code or files of more than one game is split by game: `petz/` for Petz 5, `oddballz/` for
Oddballz and `shared/` for what both use.

| Directory | Purpose |
| --- | --- |
| [`web/`](../../web/) | Each game's browser code (`web/petz/`: the reconstructed engine, renderer, audio and game interface; `web/oddballz/`), what both use (`web/shared/`), the game chooser (`web/games/`) and the texts (`web/content/`). |
| [`server/`](../../server/) | Python: each game's original-format readers (`server/petz/`, `server/oddballz/`) and the local asset/API server both games use (`server/shared/`). |
| [`resources/`](../../resources/) | Each game's assets as named files, kept byte for byte (`resources/petz/`, `resources/oddballz/`), and the pictures both use (`resources/shared/`). |
| [`tests/`](../../tests/) | Unit, original-resource, native-evidence and browser integration tests (`tests/petz/`, `tests/oddballz/`, `tests/shared/`). |
| [`tools/`](../../tools/) | Each game's asset import, conversion and verification (`tools/petz/`, `tools/oddballz/`), and the build, release and changelog tools (`tools/shared/`). |
| [`docs/`](../README.md) | This documentation: architecture, engine/format documentation, evidence and the completion plan. |

The browser executes each reconstructed game. The original Windows programs are
not runtime dependencies; their resources remain data, separate from engine code.

## Documentation

- [Documentation index](../README.md)
- [Completion plan and fidelity requirements](completion-plan.md)
- [Architecture and deployment](architecture.md)
- [Petz 5](../petz/README.md), among its pages:
  - [Native gameplay and actor runtime](../petz/engine/README.md)
  - [Rendering and anatomy](../petz/engine/rendering.md)
  - [SCP execution and animation](../petz/engine/script-runtime.md)
  - [Pet/breed formats and compatibility](../petz/formats/save-formats.md)
  - [Browser pet storage](../petz/interface/file-storage.md)
  - [Bugs of the original Petz 5](../petz/original-game/README.md#bugs-of-the-original-game)
- [Oddballz](../oddballz/README.md)
- [The interface both games share](../interface/README.md)
- [Testing and fidelity validation](../testing/README.md)

## Development

Run the Python test suite from the repository root:

```powershell
python -m unittest discover -s tests -v
```

Original-resource tests require locally supplied assets. Browser integration
tests have separate prerequisites and use isolated browser contexts. See the
[testing guide](../testing/README.md) for those commands and evidence requirements.

Gameplay changes require original evidence and regression coverage for shared
state, random-number ordering, action completion, resource ownership and saves.
The testing guide distinguishes component checks from application integration
and original-game parity.

## Original resources and attribution

Original Petz game resources and private pet saves are not distributed with this
repository. Supply files you are entitled to use and keep the original installation
and saves intact. Asset decoding does not grant redistribution rights.

External references and their attribution are recorded in the
[source catalog](../research/references.md). Technical specifications and reconstruction
evidence are available in [the documentation](../README.md).

## Folder layout by game (reorganization)

Folders that hold things for more than one game are split as `<folder>/petz`, `<folder>/oddballz` and `<folder>/shared`. The move is done in stages, one push each, so a failed hosted build points at one stage.

- **Stage 1 (done locally, awaiting the hosted build):** `assets/` became `resources/petz/`, `assets-oddballz/` became `resources/oddballz/`, and `branding/` became `resources/shared/branding/`. The ignored build output follows: `build/resources/petz/` and `build/resources/oddballz/`. Paths inside the published image (`/app/assets`) and mod pack member paths (`assets/breeds/...`) are separate formats and did not change.
- **Stage 2 (done locally, awaiting the hosted build):** `tools/petz/` (the asset package `tools.petz.assets` and Petz 5 scripts), `tools/oddballz/` (`tools.oddballz.assets`, site icons) and `tools/shared/` (build, release, compression, changelog). `tests/petz/`, `tests/oddballz/` and `tests/shared/`, each a Python package; fixtures are under `tests/petz/fixtures/`. Test pages and fixtures the source server serves are at `/tests/petz/...`. A check started as a script finds the launch guard in `tests/shared/`.
- **Stage 3, browser files (done locally, awaiting the hosted build):** the Petz 5 browser modules are in `web/petz/` and the 24 modules Oddballz uses too are in `web/shared/`. The source server serves each file at its path under `web/`: `/petz/app.js`, `/shared/browser-i18n.js`. The Petz page is at `/petz/`. `web/content/`, `web/icons/` and `web/vendor/` did not move, and neither did `/api/...`. A published release is still one flat folder under `/releases/<id>/`; `tools/shared/build_web_release.mjs` reads the two source folders.
- **Stage 3, Python (done locally, awaiting the hosted build):** all Python code is under `server/`: `server/shared/` (the web server both games use: `server.py`, `runtime_config.py`, `game_chooser.py`, `public_url.py`, `crash_reports.py`, `changelog.py`, `browser_i18n.py`), `server/petz/` (the Petz 5 readers and features) and `server/oddballz/` (the Oddballz readers). Start the source server with `python -m server.shared.server`; modules are `server.petz.assets`, `server.oddballz.cabinet` and so on. `deploy/` (the production server and its checks) did not move.
