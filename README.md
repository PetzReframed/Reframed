# Petz5Reframed

A ground-up remake of **Petz 5** for modern browsers.

The compatibility target covers the original game's pet behavior,
personality and learning, life simulation, breeding, movement, interactions,
toys, clothing, scenes, hosts, mini-games, rendering, animation, sound and saved
pet identity. Original rules and quirks are preserved, with confirmed
original-game defects tracked in the [bug-fix record](docs/bug-fixes.md).

Quality-of-life changes apply to the interface and running the game: modern
display support, accessible contained menus, local file management, backups and
optional runtime controls. They must not silently change the underlying gameplay.

`.pet`, `.dog` and `.cat` files must remain compatible with the original game.
Other assets may be converted to modern formats, and the
implementation may be modernized while preserving original behavior. See the
[asset conversion policy](docs/assets-and-running.md#asset-conversion-policy).

**Development status:** the main application uses a prototype playroom.
Native actor/world integration is tested separately with original resources;
complete gameplay integration remains in progress. See the
[implementation status](docs/implementation-status.md) for supported behavior
and limitations, and the [completion plan](docs/completion-plan.md) for remaining work.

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

The browser executes the reconstructed engine. The original Windows game is
not a runtime dependency; its resources remain data, separate from engine code.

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
- [Original Petz 5 bug fixes](docs/bug-fixes.md)

## Development

Run the Python test suite from the repository root:

```powershell
python -m unittest discover -s tests -v
```

Original-resource tests require locally supplied assets. Browser integration
tests have separate prerequisites and use isolated browser contexts. See the
[testing guide](docs/testing.md) for those commands and evidence requirements.

Gameplay changes require original evidence and regression coverage for shared
state, random-number ordering, action completion, resource ownership and saves.
The testing guide distinguishes component checks from application integration
and original-game parity.

## Original resources and attribution

Original Petz game resources and private pet saves are not distributed with this
repository. Supply files you are entitled to use and keep the original installation
and saves intact. Asset decoding does not grant redistribution rights.

External references and their attribution are recorded in the
[source catalog](docs/references.md). Technical specifications and reconstruction
evidence are available in [the documentation](docs/README.md).
