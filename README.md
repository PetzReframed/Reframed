# Reframed

Reframed rebuilds classic virtual pet games for modern browsers, each ported from its original program and files
without an emulator. It holds two games so far, Petz 5 and Oddballz (PF.Magic, 1996), on one site with a page for
choosing between them; more games of the same family, such as PF.Magic's Babyz, may be added later. Everything a
player does runs in the browser: the server serves the games' files and, where a deployment turns them on, keeps
crash reports and the pets Petz 5 players offer each other for adoption.

Development is ongoing; what works and what does not yet is in the
[implementation status](https://github.com/PetzReframed/Reframed-Docs/blob/main/project/implementation-status.md).

## What is in it

- **Petz 5.** The original game's routines, reconstructed in JavaScript over a copy of the original program's memory,
  run at the original 20 updates a second. Drawing is smoothed to the screen's rate on top of that, never by delaying
  input. Original `.pet`, `.dog` and `.cat` files can be brought in and taken out. Its port additions include
  rehoming between players at the Adoption Center, voice commands, the Tools > Breed window and files made for
  Petz 4 from Local Files.
- **Oddballz.** Ported from its original program and the files of its disk, with the six eggs that were offered as
  downloads; the original program is read, never run. Its port additions include several creatures out at once,
  with copies of the Shelf's toys.
- **What the games share** (`web/shared/`). The page around each game and its windows, Local Files (the files a
  player brings into a game or takes out of it), backup and restore, the Picture Gallery and photos, the Welcome
  page, and browser storage that keeps each game's data under its own names. Oddballz uses Petz 5's systems through
  this code rather than look-alikes of its own.

Each port addition is described, with what it changes, in the documentation.

## Running it

Requires Python 3.11 or newer and Node.js. The first start builds Petz 5's files from `resources/petz/` into
`build/` (a few minutes).

```powershell
git clone https://github.com/PetzReframed/Reframed
cd Reframed
python -m server.shared.server --port 8000
```

Then open <http://127.0.0.1:8000/games/>, the game chooser, or a game's own address: Petz 5 is at `/` and Oddballz
at `/oddballz/`. Petz 5's Welcome page has a Games button and the Oddballz page a Games link, both leading to the
chooser. Oddballz needs its bundle built once: `python -m tools.oddballz.assets bundle --include-food`. The
chooser and Oddballz are served while the deployment setting `PETZ_GAME_CHOOSER` is on, as it is by default; with it
off, the site is Petz 5 alone ([game chooser](https://github.com/PetzReframed/Reframed-Docs/blob/main/setup/deployment-settings.md#game-chooser)).

The repository's workflow builds a container image with the games' files and publishes it as a private package;
`compose.yaml` runs the app alone (HTTPS and the reverse proxy are the deployment's). See
[Docker deployment](https://github.com/PetzReframed/Reframed-Docs/blob/main/setup/docker.md) and
[deployment settings](https://github.com/PetzReframed/Reframed-Docs/blob/main/setup/deployment-settings.md).

## Repository layout

A folder that holds code or files of more than one game is split by game: `petz/` for Petz 5, `oddballz/` for
Oddballz and `shared/` for what both use.

| Folder | What it holds |
| --- | --- |
| `web/petz/`, `web/oddballz/` | Each game's browser code |
| `web/shared/` | The browser code both games use: the page and its windows, Local Files, backups, photos, storage |
| `web/games/` | The game chooser |
| `web/content/` | The interface text catalogue both games read, and Petz 5's texts, help pages and changelog (`changelog/`) |
| `web/oddballz/content/` | Oddballz's changelog (`changelog/`) |
| `server/petz/`, `server/oddballz/`, `server/shared/` | The Python server: each game's readers of its original files, Petz 5's asset build and rehoming, and the web server both games use, with crash reports, changelogs and the chooser setting |
| `resources/petz/`, `resources/oddballz/`, `resources/shared/` | Each game's assets as named files, kept byte for byte, and the pictures both games use |
| `tools/petz/`, `tools/oddballz/`, `tools/shared/` | Each game's asset import, build and verification; the shared build, release and changelog tools |
| `tests/petz/`, `tests/oddballz/`, `tests/shared/` | Node and Python tests and browser checks of each game and of what they share |
| `deploy/`, `.github/workflows/` | The production server, the container image's checks, and the build and publish workflows |
| `wasm/` | The source of Petz 5's WebAssembly pixel kernels |

### Adding a game

A new game gets folders of its own beside the others (`web/<game>/`, `server/<game>/`, `tools/<game>/`,
`resources/<game>/`, `tests/<game>/`) and a folder of its own in the documentation, beside `petz/` and `oddballz/`.
Nothing finds a game by itself: the places that serve or list the games name each one, and a new game is entered
there beside Oddballz. The main ones are:

- the address and routes of its page and files (`server/shared/game_chooser.py`, `server/shared/server.py`,
  `deploy/server.py`) and the release build (`tools/shared/build_web_release.mjs`); like Oddballz's, they are served
  while the chooser is on;
- a tile on the chooser page (`web/games/index.html`), with its name in the text catalogue
  (`chooser.game.<game>` in `web/content/ui-en.json`);
- a changelog folder, `web/<game>/content/changelog/`, entered in `server/shared/changelog.py`, in the changelog
  check and announcement tools (`tools/shared/`) and in the build workflow's announcement steps.

## Documentation

Documentation is in [Reframed-Docs](https://github.com/PetzReframed/Reframed-Docs). For local development, keep
its checkout beside this repository as `../Petz5Reframed-Docs`.

- [Project overview](https://github.com/PetzReframed/Reframed-Docs/blob/main/project/project-overview.md): the
  games and the compatibility target of each
- [Petz 5](https://github.com/PetzReframed/Reframed-Docs/blob/main/petz/README.md) and
  [Oddballz](https://github.com/PetzReframed/Reframed-Docs/blob/main/oddballz/README.md): each game's own pages
- [The interface both games share](https://github.com/PetzReframed/Reframed-Docs/blob/main/interface/README.md)
- [Setup and asset management](https://github.com/PetzReframed/Reframed-Docs/blob/main/setup/assets-and-running.md)
- [Game builds and Mods validation](https://github.com/PetzReframed/Reframed-Docs/blob/main/setup/ci.md)
- [Completion plan](https://github.com/PetzReframed/Reframed-Docs/blob/main/project/completion-plan.md)
- [Testing](https://github.com/PetzReframed/Reframed-Docs/blob/main/testing/README.md)

## Related repositories

- [Reframed-Mods](https://github.com/PetzReframed/Reframed-Mods): the catalog and data-only resource packs for
  Petz 5's mods.
- [Reframed-Bug-Tracker-Bot](https://github.com/PetzReframed/Reframed-Bug-Tracker-Bot): posts a server's crash and
  bug reports to a Discord channel.
- [Reframed-Rehome-Bot](https://github.com/PetzReframed/Reframed-Rehome-Bot): announces in a Discord channel the
  Petz 5 pets waiting for a new home, and edits the post when one is adopted.

## Contributing

[AGENTS.md](AGENTS.md) holds the project's rules: how to write for a public repository, no machine paths, game logic at
the original update rate, original file formats only at import and export, and tests that build their own pets. A
change players can see gets a line in the dated changelog of its game (`web/content/changelog/` for Petz 5,
`web/oddballz/content/changelog/` for Oddballz); `python -m tools.shared.check_changelog` checks each game's folder.

## Licence

The project's own code is under the [MIT licence](LICENSE). Petz 5, Oddballz and their original artwork, sounds and
game content belong to their respective rights holders.
