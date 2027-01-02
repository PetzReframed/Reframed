# Reframed

Reframed is a fan project that lets you play PF.Magic’s virtual pet games in your browser or on your desktop.

| Game | Browser | Desktop |
| --- | --- | --- |
| <img src="web/icons/icon-192.png" width="24" height="24" alt=""> **Petz Reframed** | [Play Petz](https://reframed.petzonline.party/petz/) | [Windows][petz-win] · [macOS][petz-mac] · [Linux (.deb)][petz-linux] |
| <img src="web/oddballz/icons/icon-192.png" width="24" height="24" alt=""> **Oddballz Reframed** | [Play Oddballz](https://reframed.petzonline.party/oddballz/) | [Windows][odd-win] · [macOS][odd-mac] · [Linux (.deb)][odd-linux] |
| <img src="web/babyz/icons/icon-192.png" width="24" height="24" alt=""> **Babyz Reframed** | [Play Babyz](https://reframed.petzonline.party/babyz/) | [Windows][babyz-win] · [macOS][babyz-mac] · [Linux (.deb)][babyz-linux] |
| <img src="web/petz/image/icon.png" width="24" height="24" alt=""> **Image Maker** | [Open Image Maker](https://reframed.petzonline.party/tools/image-maker/) | [Windows][image-win] · [macOS][image-mac] · [Linux (.deb)][image-linux] |

[Game chooser](https://reframed.petzonline.party/games/) · [All releases](https://github.com/PetzReframed/Reframed/releases) · [Discord](https://discord.com/invite/6YS8SAqZsV) · [Report a bug](https://github.com/PetzReframed/Reframed/issues)

## Petz

Still have a `.pet` file from the original game? Open **File → File Manager → Upload** to bring that pet back. You can add custom `.cat` and `.dog` breed files in the same window.

At the Adoption Center you can pick a new puppy or kitten, or [adopt a pet another player raised](docs/petz/interface/rehoming-and-sharing.md).

Petz starts in the Petz 4 rooms. To switch to the Petz 5 rooms, go to **Options → General Options → Gameplay → Room Set**.

## Oddballz

Hatch any of the seven original Oddballz or try one of the six eggs once offered as separate downloads. You can [let several creatures share the playpen](docs/oddballz/several-creatures-out.md) and see who gets to the toys first.

## Babyz

Adopt a baby or twins, or bring back a `.baby` save through **Babyz → Import** or **File → File Manager**. Invite up to three babies with **Play Together**, explore all [seven rooms](docs/babyz/README.md), feed them in the Kitchen, dress them from the closets, play the fifteen records in the Family Room and save snapshots in each Baby Book.

## Moving your saves

Web saves stay in the browser profile you used to play. Before clearing site data or switching devices, choose **File → Backup → Download** (or **File → Back Up** in Babyz). On the new device, choose **File → Restore** and select the [backup ZIP](docs/interface/backup-and-restore.md).

## Run a local copy

Install Python 3.11 or newer and Node.js. The repository includes the game assets, so you can start without an original installation.

```sh
git clone https://github.com/PetzReframed/Reframed
cd Reframed
npm ci --ignore-scripts
python -m tools.oddballz.assets bundle --include-food
python -m tools.babyz.assets build
python -m server.shared.server --port 8000
```

The Oddballz and Babyz build commands only need to run once. Skip either command if you only want Petz. The server takes a few minutes to build the Petz files on first start. Once it’s ready, visit the [local game chooser](http://127.0.0.1:8000/games/) and leave the terminal running.

See [local setup](docs/setup/assets-and-running.md) for build details or [hosting with Docker](docs/setup/docker.md) to run a public server.

## Contributing

The [contribution guide](CONTRIBUTING.md) covers bug reports, feature requests and pull requests. See the [documentation](docs/README.md) for how the games work and the [roadmap](https://github.com/orgs/PetzReframed/projects/1) for planned changes.

[Code of conduct](CODE_OF_CONDUCT.md) · [Report a security issue privately](SECURITY.md)

The [mod catalog](https://github.com/PetzReframed/Reframed-Mods), [Rehome bot](https://github.com/PetzReframed/Reframed-Rehome-Bot) and [bug tracker bot](https://github.com/PetzReframed/Reframed-Bug-Tracker-Bot) live in separate repositories.

## Generative AI disclosure

We use generative AI to write and debug Reframed’s code and to create automated tests.

## Licence

The [MIT licence](LICENSE) covers Reframed’s code and documentation. The original games, artwork, sounds and other game content belong to their respective rights holders.

The 15 [Babyz MIDI arrangements](docs/babyz/songs.md#reframed-arrangements) created for Reframed are dedicated to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

[petz-win]: https://github.com/PetzReframed/Reframed/releases/latest/download/Petz-Reframed-windows-x64.exe
[petz-mac]: https://github.com/PetzReframed/Reframed/releases/latest/download/Petz-Reframed-macos-universal.dmg
[petz-linux]: https://github.com/PetzReframed/Reframed/releases/latest/download/Petz-Reframed-linux-x64.deb
[odd-win]: https://github.com/PetzReframed/Reframed/releases/latest/download/Oddballz-Reframed-windows-x64.exe
[odd-mac]: https://github.com/PetzReframed/Reframed/releases/latest/download/Oddballz-Reframed-macos-universal.dmg
[odd-linux]: https://github.com/PetzReframed/Reframed/releases/latest/download/Oddballz-Reframed-linux-x64.deb
[babyz-win]: https://github.com/PetzReframed/Reframed/releases/latest/download/Babyz-Reframed-windows-x64.exe
[babyz-mac]: https://github.com/PetzReframed/Reframed/releases/latest/download/Babyz-Reframed-macos-universal.dmg
[babyz-linux]: https://github.com/PetzReframed/Reframed/releases/latest/download/Babyz-Reframed-linux-x64.deb
[image-win]: https://github.com/PetzReframed/Reframed/releases/latest/download/Image-Maker-Reframed-windows-x64.exe
[image-mac]: https://github.com/PetzReframed/Reframed/releases/latest/download/Image-Maker-Reframed-macos-universal.dmg
[image-linux]: https://github.com/PetzReframed/Reframed/releases/latest/download/Image-Maker-Reframed-linux-x64.deb
