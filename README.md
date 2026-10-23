# Petz5Reframed

A ground-up remake of **Petz 5** for modern browsers.

The compatibility target is the original game, **one to one**: pet behavior,
personality and learning, life simulation, breeding, movement, interactions,
toys, clothing, scenes, hosts, mini-games, rendering, animation, sound and saved
pet identity. Original rules and quirks are part of that target. This is not an
animation viewer or a simplified replacement game.

Quality-of-life changes apply to the interface and running the game: modern
display support, accessible contained menus, local file management, backups and
optional runtime controls. They must not silently change the underlying gameplay.

`.pet`, `.dog` and `.cat` files must remain compatible with the original game.
Other assets may be converted to modern formats, as audio already is, and the
implementation may be modernized while preserving original behavior. See the
[asset conversion policy](docs/assets-and-running.md#asset-conversion-policy).

**Development status:** the remake is not feature-complete. Recovered native
subsystems and their integration are at different stages; existing non-equivalent
runtime paths still need replacement. See the [completion plan](docs/completion-plan.md)
for the remaining work and the [implementation status](docs/implementation-status.md)
for current limitations. Component test counts are not a measure of game completion.

## Run locally

Requires **Python 3.11+**, Microsoft Edge for the currently validated browser
configuration, and your own Petz 5 game files. The normal application does not
require Node.js, Docker or the Windows game executable at runtime.

From the repository directory, with the server stopped, import your installation:

```powershell
python -m petz.import_assets --game-dir 'D:\Others\Petz 5'
```

Replace that path with your installation location. Import copies resources into
the project's `assets` directory; it does not modify the original installation.
Imported assets are excluded from Git.

Start the game:

```powershell
python -m petz.server --port 8000
```

Open **http://127.0.0.1:8000**. Keep the terminal running; Ctrl+C stops the server.
The server listens on loopback only and must not be exposed directly to the internet.
On Windows, `.\start.ps1` is an alternative launcher.

The complete `assets` directory must accompany a relocated installation of this
project. Once imported, the normal runtime reads that bundle rather than the
original game directory. See [asset setup and portability](docs/assets-and-running.md)
for verification, upgrades and alternate asset locations.

## Project structure

| Directory | Purpose |
| --- | --- |
| [`web/`](web/) | JavaScript game engine, native-system reconstruction, renderer, audio and game interface. |
| [`petz/`](petz/) | Python asset import, original-format readers and local asset/API server. |
| [`assets/`](assets/) | Locally imported source resources and validated browser-ready derivatives; not redistributed. |
| [`tests/`](tests/) | Unit, original-resource, native-evidence and browser integration tests. |
| [`tools/`](tools/) | Development, conversion and reconstruction utilities. |
| [`docs/`](docs/) | Architecture, engine/format documentation, evidence and the completion plan. |

The implementation runs new code; it does not stream, embed or execute the
original Windows game. Original resources remain data, separate from engine code.

## Documentation

- [Documentation index](docs/README.md)
- [Completion plan and fidelity requirements](docs/completion-plan.md)
- [Architecture and deployment](docs/architecture.md)
- [Native gameplay and actor runtime](docs/game-runtime.md)
- [Rendering and anatomy](docs/rendering.md)
- [SCP execution and animation](docs/script-runtime.md)
- [Pet/breed formats and compatibility](docs/save-formats.md)
- [Game interface and runtime controls](docs/game-ui.md)
- [Local files, backups and recovery](docs/file-storage.md)
- [Testing and fidelity validation](docs/testing.md)

## Development

Run the Python test suite from the repository root:

```powershell
python -m unittest discover -s tests -v
```

Original-resource tests require locally supplied assets. Browser integration
tests have separate prerequisites and use isolated browser contexts. See the
[testing guide](docs/testing.md) for those commands and evidence requirements.

Changes to gameplay must be grounded in the original implementation and connected
to the real runtime. Preserve shared state, random-number ordering, action
completion, resource ownership and save behavior. Do not replace an unsupported
native path with an invented animation, statistic update or success result.
Test fixtures are development tools, not game features or replacement assets.

## Original resources and attribution

Original Petz game resources and private pet saves are not distributed with this
repository. Supply files you are entitled to use and keep the original installation
and saves intact. Asset decoding does not grant redistribution rights.

External references and their attribution are recorded in the
[source catalog](docs/references.md). Reconstruction evidence and detailed
implementation notes belong in [the documentation](docs/README.md), not this README.
