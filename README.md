# Petz 5 Reframed

Petz 5 rebuilt for modern browsers from the original program and its files, with Oddballz (PF.Magic, 1996) as a
second game on the same site. Everything a player does runs in the browser: the server serves the game's files and,
where a deployment turns them on, keeps crash reports and the pets players offer each other for adoption. Original
`.pet`, `.dog` and `.cat` files can be brought in and taken out.

Development is ongoing; what works and what does not yet is in the
[implementation status](https://github.com/PetzReframed/Reframed-Docs/blob/main/project/implementation-status.md).

## What is in it

- **Petz 5.** The original game's routines, reconstructed in JavaScript over a copy of the original program's memory,
  run at the original 20 updates a second. Drawing is smoothed to the screen's rate on top of that, never by delaying
  input.
- **Oddballz.** Ported the same way, and built on the shared windows, Local Files, backups and photos of Petz 5.
- **Port additions.** Local Files (pets, skins, songs, breeds and playscenes in and out, files for Petz 4), backup
  and restore, rehoming between players at the Adoption Center, voice commands, the Tools > Breed window, and several
  Oddballz out at once with copies of their toys. Each is described, with what it changes, in the documentation.

## Running it

Requires Python 3.11 or newer and Node.js. The first start builds the game's files from `resources/petz/` into
`build/` (a few minutes).

```powershell
git clone https://github.com/PetzReframed/Reframed
cd Reframed
python -m server.shared.server --port 8000
```

Then open <http://127.0.0.1:8000/>. Petz 5 is at `/`, the game chooser at `/games/` and Oddballz at `/oddballz/`.
Oddballz needs its bundle built once: `python -m tools.oddballz.assets bundle --include-food`.

The repository's workflow builds a container image with the game's files and publishes it as a private package;
`compose.yaml` runs the app alone (HTTPS and the reverse proxy are the deployment's). See
[Docker deployment](https://github.com/PetzReframed/Reframed-Docs/blob/main/setup/docker.md) and
[deployment settings](https://github.com/PetzReframed/Reframed-Docs/blob/main/setup/deployment-settings.md).

## Repository layout

| Folder | What it holds |
| --- | --- |
| `web/petz/`, `web/oddballz/`, `web/shared/`, `web/games/` | The two games' browser code, what they share, and the game chooser |
| `web/content/`, `web/oddballz/content/` | Texts, help pages and each game's player changelog |
| `server/` | The Python server: files, the asset build, crash reports, rehoming |
| `resources/petz/`, `resources/oddballz/` | The games' assets as named files, kept byte for byte |
| `tools/` | Asset import, build and verification, release and check tools |
| `tests/` | Node and Python tests and the browser checks |
| `deploy/`, `.github/workflows/` | The container image, its checks, and the build and publish workflows |
| `wasm/` | The source of the WebAssembly pixel kernels |

## Documentation

Documentation is in [Reframed-Docs](https://github.com/PetzReframed/Reframed-Docs). For local development, keep
its checkout beside this repository as `../Petz5Reframed-Docs`.

- [Project overview](https://github.com/PetzReframed/Reframed-Docs/blob/main/project/project-overview.md)
- [Setup and asset management](https://github.com/PetzReframed/Reframed-Docs/blob/main/setup/assets-and-running.md)
- [Game builds and Mods validation](https://github.com/PetzReframed/Reframed-Docs/blob/main/setup/ci.md)
- [Oddballz](https://github.com/PetzReframed/Reframed-Docs/blob/main/oddballz/README.md)
- [Completion plan](https://github.com/PetzReframed/Reframed-Docs/blob/main/project/completion-plan.md)
- [Testing](https://github.com/PetzReframed/Reframed-Docs/blob/main/testing/README.md)

## Related repositories

- [Reframed-Mods](https://github.com/PetzReframed/Reframed-Mods): the catalog and data-only resource packs for mods.
- [Reframed-Bug-Tracker-Bot](https://github.com/PetzReframed/Reframed-Bug-Tracker-Bot): posts a server's crash and
  bug reports to a Discord channel.
- [Reframed-Rehome-Bot](https://github.com/PetzReframed/Reframed-Rehome-Bot): announces in a Discord channel the pets
  waiting for a new home, and edits the post when one is adopted.

## Contributing

[AGENTS.md](AGENTS.md) holds the project's rules: how to write for a public repository, no machine paths, game logic at
the original update rate, original file formats only at import and export, and tests that build their own pets. A
change players can see gets a line in the dated changelog of its game (`web/content/changelog/` for Petz 5,
`web/oddballz/content/changelog/` for Oddballz); `python -m tools.shared.check_changelog` checks both.

## Licence

The project's own code is under the [MIT licence](LICENSE). Petz 5, Oddballz and their original artwork, sounds and
game content belong to their respective rights holders.
