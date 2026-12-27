# Set-up and deployment

[Documentation](../README.md)

Use these guides to run the game locally, prepare its assets or deploy it with Docker.

To configure a server, copy `.env.example` to `.env`. For menu keys, accepted values and examples, see [Game controls and player defaults](deployment-settings.md#game-controls-and-player-defaults). For host folders and permissions, see [Data and log folders](docker.md#data-and-log-folders).

| Page | Contents |
| --- | --- |
| [Running the game and managing assets](assets-and-running.md) | Local startup, asset imports, manifests, bundle validation and portability. |
| [Environment names for local set-up](environment.md) | Environment variables that point tools and tests to files outside the repository. |
| [Deployment settings](deployment-settings.md) | How `.env` configures startup, game controls, crash reports, rehoming, mods and intro pages. |
| [Deployment menus and routes](deployment-menus-and-routes.md) | Bug reports, editable Help and About, menu and toolbar restriction keys, voice commands, update feed, link previews, game chooser and Docker environment settings. |
| [Docker deployment](docker.md) | Packaging prepared assets in the Docker image, configuring the reverse proxy, checking service health and persisting data. |
| [Game builds and Mods validation](ci.md) | GitHub workflows for asset-free checks, container builds and publication, Mods validation and announcements. |
| [Browser dependencies](browser-dependencies.md) | Pinned browser libraries and build tools, their licences and refresh commands. |
| [The GitHub wiki](wiki.md) | How to generate and publish the wiki, including page names, links, initial setup and local builds. |

## Bugs

### Port

| Bug | Page |
| --- | --- |
| [Discord could hide later dates in an announcement](bugs/port/discord-changelog-embeds.md) | [Game builds and Mods validation](ci.md#changelog-on-discord) |
| [New source modules unavailable until restart](bugs/port/new-source-modules-unavailable.md) | [Running the game and managing assets](assets-and-running.md) |
