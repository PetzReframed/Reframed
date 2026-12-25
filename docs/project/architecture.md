# Architecture and deployment

[Documentation](../README.md) | [Project](README.md)

How the project's code is divided between the player's browser and the server, and the deployment boundaries; both
hold for every game of the project. The module list and the original resource formats below are Petz 5's. Oddballz's
readers, page and bundle are listed in [Oddballz: scope and assets](../oddballz/scope-and-assets.md#where-things-are),
and its formats are in [Oddballz: formats and the bundle](../oddballz/formats-and-bundle.md). Babyz's asset pipeline,
room preparers and browser modules are described in [Build the Babyz house](../babyz/assets.md) and
[Babyz Reframed](../babyz/README.md).

## Implementation

- `server/petz/assets.py`: bounds-checked x86 PE resource reader; partial LNZ,
  BHD/BDT and BMP/DIB decoding. No `LoadLibrary`, executable launching or extraction.
- `server/shared/server.py`: local development HTTP server with fixed static/API routes.
- `server/petz/scp.py`: independent SCP reader, executable descriptor discovery, nested
  expression decoder, and restricted frame-trace compiler.
- `web/`: the game page and the native Application (`web/petz/app.js` loads the
  deployment settings and mounts `web/petz/native-application-page.js`), Canvas
  rendering, browser platform services and local save; also the separate
  `/pets`, `/scripts` and `/textures` research inspectors.
- `web/shared/renderer.js`: isolated model projection and tapered-line renderer, shared
  by the research inspectors, browser regression tests and Babyz's live drawing of the
  dolls and the baby (`web/babyz/ball-model-drawing.mjs`).
- `web/petz/script-vm.js`: bounded, browser-native control-flow trace runner.
- `web/petz/transitions.js`: transition eligibility, bounded ordered path search and
  special-state handling.
- `tests/`: generated binary fixtures and HTTP tests, plus opt-in local-asset tests.

Malformed or unsupported resources produce visible errors instead of substitute
assets.
PE data is cached in memory (up to six files); restart after importing asset updates.

## Browser and server responsibilities

The deployment target is a client-side game. Each player's browser owns the
world clock, pet simulation and AI, movement, rendering, animation, audio and
player interactions. Original-format save processing and local persistence also
belong in the browser. Normal gameplay must not require a server process that
simulates or renders each player's session.

A Docker deployment serves the application and cacheable assets. Resource
conversion should run during asset import or produce shared cached output;
remaining decoding needed during play should run in the browser. Accounts,
remote backups and multiplayer would add separate server responsibilities.

The current development server still decodes and prepares some resources, and
the individual LNZ preview uses transient server rendering. These are existing
implementation boundaries, not the intended production gameplay architecture.
Deployment validation must establish that loaded gameplay continues without
per-frame requests or server simulation, and measure client and server costs
before making capacity claims.

The native-world browser regression verifies 200 simulation ticks, Canvas
publication and original audio with networking disabled after initialization
and no gameplay requests. The desktop apps serve the same browser code and
verified assets over loopback so all three games also run offline.

## Format research and deployment

The supplied installation has x86 PE32 containers under `.cat`, `.dog`, `.toy`,
`.clo`, `.env` and `.dll` extensions. Adult breeds include LNZ text; scenes include
BMP backgrounds; the species DLLs include BHD directories and **BDT** animation
payloads. The directory/frame layout documented in the community as BHD/BHT also
matches the sampled BDT resources in this installation.

Useful prior work:

- [Petz file-format research](https://github.com/thenickdude/petz-file-formats)
  and [animation format description](https://github.com/thenickdude/petz-file-formats/tree/master/animations).
  The implementation here independently uses Python's standard library.
- [PetzNET](https://github.com/faebots/PetzNET): a separate library documenting
  support for breed/LNZ data; not a dependency of this project.
- [LNZ field documentation](https://petz.miraheze.org/wiki/LNZ) and
  [LNZ Pro field guide](https://petz.filthyhippie.net/lnz-pro-101.html):
  corroboration for Add Ball and Linez layouts found in the installed resources.
- [OpenPetz](https://github.com/OpenPetz/OpenPetz), inspected at commit
  `6ea7ddf76ba7d4f323605fe09ce761280fa92658`: SCP research supplied initial format
  leads. The decoder here is independent, uses no OpenPetz dependencies or copied
  source/assets, and verifies those leads against locally supplied game data.

The repository tracks the converted named asset trees under `resources/`
(`resources/petz/`, `resources/oddballz/` and `resources/babyz/`). The published
production Docker image packages the exported runtime assets and offline HTTP
compression sidecars with no host asset mount required, while the canonical
engine artifact and intermediate `runtime` image used by source CI remain
asset-free. Inspection stays local to the browser; explicit individual preview
sends decoded LNZ definitions to your own application server for transient
rendering. Original game executables, artwork, sounds and other game content
belong to their respective rights holders.

[Docker deployment](../setup/docker.md) provides an app-only game-file server image,
a non-root container and persistent data and report volumes.
Connect your own Nginx for HTTPS, certificates and deployment access control. Container execution and browser acceptance
remain explicit CI/deployment gates. The development server stays loopback-only
and must not be exposed directly. Docker serves game files and optional crash
reports; it does not add multiplayer or shared simulation.
