# Reframed

Play **Petz Reframed** and **Oddballz** in your browser or on your desktop. Reframed is a fan project based on PF.Magic’s virtual pet games and their sequels.

[Play Reframed](https://reframed.petzonline.party/games) · [Download for Windows, macOS, or Linux](https://github.com/PetzReframed/Reframed/releases) · [Join us on Discord](https://discord.com/invite/6YS8SAqZsV)

## The games

**Petz Reframed** brings together Petz 4 and Petz 5. It lets you adopt, raise, and breed Dogz and Catz. If you still have pets or breeds from the original game, you can bring in your `.pet`, `.dog`, and `.cat` files. Start in Petz 4 rooms or switch to Petz 5 in General Options > Gameplay, and bring out your favorite Petz 4 toys. You can offer a pet to another player through the Adoption Center.

**Oddballz** starts with a crate of eggs. Hatch a creature, feed it, and try the toys on the shelf to see how it reacts. The port includes the six downloadable eggs and lets several creatures share the playpen.

**Babyz** is in development. You can follow the work in the [Babyz documentation](docs/babyz/README.md).

Both games run on your device. When you play on the web, your saves stay in that browser. Use **File → Backup** in Petz to keep a copy or move your pets to another computer. See the [backup and restore guide](docs/interface/backup-and-restore.md) for what the backup includes.

The desktop games check for updates at startup. Choose **Update** to download the update, save your session and restart the game, or **Later** to keep playing. Your operating system may ask for permission to install. If your older copy offers **Open release**, download and install the newer version once to enable one-click updates. [Desktop releases](https://github.com/PetzReframed/Reframed/releases)

## Run a local copy

Install Python 3.11 or newer and Node.js. From a terminal, run:

```sh
git clone https://github.com/PetzReframed/Reframed
cd Reframed
python -m server.shared.server --port 8000
```

The first start takes a few minutes while Petz builds its game files from the assets in the repository. Open [the local game chooser](http://127.0.0.1:8000/games/) when the server is ready.

To play Oddballz locally, build its bundle once from the same checkout:

```sh
python -m tools.oddballz.assets bundle --include-food
```

For a hosted game, the project provides a Docker image and a Compose file. The [deployment guide](docs/setup/docker.md) covers storage, HTTPS, and running behind your own reverse proxy.

## Working on Reframed

The game code lives in `web/petz/` and `web/oddballz/`. They share menus, dialogs, photos, and backups through `web/shared/`. The desktop apps use Tauri and live in `desktop/`. Petz runs its simulation at 20 updates per second, and can draw at a higher frame rate.

- [Roadmap](https://github.com/orgs/PetzReframed/projects/1) and [open issues](https://github.com/PetzReframed/Reframed/issues)
- [Petz Reframed notes](docs/petz/README.md) and [Oddballz notes](docs/oddballz/README.md)
- [Setup and game assets](docs/setup/assets-and-running.md)
- [Tests](docs/testing/README.md) and [CI builds](docs/setup/ci.md)
- [Documentation index](docs/README.md)

Before contributing, read the [project guidelines](AGENTS.md). For a change players will notice, add a short entry to the game’s dated changelog. Run `python -m tools.shared.check_changelog` to check it.

## Mods and Discord bots

- [Reframed Mods](https://github.com/PetzReframed/Reframed-Mods) hosts the Petz Reframed mod catalog and resource packs.
- [Rehome Bot](https://github.com/PetzReframed/Reframed-Rehome-Bot) posts pets looking for a home on Discord and updates each listing after adoption.
- [Bug Tracker Bot](https://github.com/PetzReframed/Reframed-Bug-Tracker-Bot) forwards player bug reports and crash reports to a Discord channel.

## Licence

Reframed’s code and its documentation in `docs/` use the [MIT licence](LICENSE). The original games, artwork, sounds, and other game content belong to their respective rights holders.
