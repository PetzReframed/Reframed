# Reframed

[Documentation](../README.md) | [Project](README.md)

Reframed brings PF.Magic’s virtual pet games to modern browsers and desktops.

## The games

[Petz 5](../petz/README.md) recreates the behavior of the original pets, toys and playscenes. Players can bring their original `.pet`, `.dog` and `.cat` files into the game. The [original-game bug index](../petz/original-game/README.md#bugs-of-the-original-game) records deliberate fixes to the original behavior.

[Oddballz](../oddballz/README.md) covers the seven retail creatures and six downloadable eggs. Its [scope and assets](../oddballz/scope-and-assets.md#scope) explain which editions and features the port covers.

[Babyz](../babyz/README.md) offers all seven rooms of the house in the browser and in desktop apps, with single, twin and imported `.baby` adoptions, group play for up to three babies, voice controls, records and Baby Books.

## Petz compatibility

Simulation, drawing and saves run on the player’s device. The compatibility target includes the original timing and random choices, all 157 Petz 5 toy modules and the twelve [earlier-game toys](../petz/world/toy-families.md#earlier-game-toys). Checks follow normal player actions in both the worker and main-thread runtimes, including taking out a toy, changing rooms, reloading and putting it away.

## Run locally

See [local setup](../setup/assets-and-running.md) for the server and game resources. The [game chooser](https://reframed.petzonline.party/games/) offers browser play for Petz 5, Oddballz and Babyz (with desktop download links for Petz 5 and Oddballz on the chooser page), and Windows, macOS and Linux desktop installers for all three games are published on [GitHub Releases](https://github.com/PetzReframed/Reframed/releases).

## Project structure

Game-specific code lives under `petz/`, `oddballz/` or `babyz/` in the source, resource, tool and test directories. The games share their web server, file management and parts of their interface. See [architecture and deployment](architecture.md) for the browser and server responsibilities.

## Development

The [testing guide](../testing/README.md) explains how to run checks and compare game behavior with the originals. [GitHub Issues](https://github.com/PetzReframed/Reframed/issues) holds bug investigations and feature requests. The maintainers organize this work on the [roadmap](https://github.com/orgs/PetzReframed/projects/1).

## Original resources and attribution

See the [asset conversion policy](../setup/assets-and-running.md#asset-conversion-policy) for the formats Reframed uses and the [source catalog](../research/references.md) for external references.
