# Babyz as a third Reframed game

Babyz is planned as a browser game at `/babyz/`, alongside Petz 5 and Oddballz in the existing deployment. The first playable milestone is one baby in the Nursery that can be picked up, put down, saved and found again after a reload.

## Evidence from the installation

The reference installation contains seven room modules in `Resource/Area`: Attic, Back Yard, Clothes Closet, Family Room, Kitchen, Nursery and Playroom. Its resource directories contain 68 toy files, 123 clothing files, three toy chests, 15 song files and 11 key files. These counts describe this installation. Identifying stock content and mapping which objects belong in each room are inventory tasks.

The installation includes `Babyz.exe`, a separately named executable backup, `BabyzRez.dll`, sound libraries, `baby.dat` and a saved `.baby` file. The two executables differ in size. Record hashes and identify their builds before selecting a reference. The installed readme describes room and toy placement reset through the Windows registry and optional voice input through ViaVoice. This makes placement settings and voice two distinct compatibility investigations.

## Babyz code reference

The Babyz Codes spreadsheet pairs codes with gender, skin tone, hair style and color, eye color, freckles, rosy cheeks, eyebrows and outfit. Use its entries to choose examples for local adoption-code checks. Verify which traits the original game derives from a code before implementing its decoder. [Babyz Codes spreadsheet](https://docs.google.com/spreadsheets/d/1LglwaCh9rpywd3PquTZ1WuUmf53vkVQVzYDzlPxUnjQ/edit?gid=0#gid=0)

## Implementation order and acceptance

| Stage | Work | Evidence required to advance |
| --- | --- | --- |
| 1. Identify the formats | Build an offline, read-only inventory for a developer-supplied installation. Trace one Nursery background, one baby pose, one toy and one sound to the containers and routines that load them. Compare the actual headers, palettes, animation and sound conventions with existing Petz readers. | Repeatable local inventory with resource identifiers and build fingerprints. A developer can decode an authored equivalent in a clean checkout and compare the original locally. |
| 2. Load the Nursery | Prepare a Babyz-specific manifest and browser entry point. Render the room, one animated baby and the initial room contents; map coordinates, depth and picking. Keep the simulation on the client. Reuse the shared menus, input and presentation components where their contracts fit. | A hosted browser can load an authored scene, pick up the baby with mouse or touch, release it onto the floor and continue ticking. Compare draw order, landing position and timing against the reference Nursery locally. |
| 3. Preserve identity and saves | Trace adoption, naming, the fields in a saved baby, and the state kept outside that file. Use Babyz-specific storage keys and backup entries. Preserve unrecognized save bytes. Treat Grandma’s House, Baby Book and BabyPix as separate data areas until their roles are verified. | Import a disposable copy, edit one known field, export and reopen it locally in the original. Reload and backup/restore recover the same baby and room in the browser. Reject malformed files without altering existing saves. Verify Petz and Oddballz data survive these operations. |
| 4. Complete the care loop and rooms | Trace feeding in the Kitchen as the first care interaction. Follow with the verified responses to toys, clothing, sleep, sounds and movement between rooms. Inventory each room’s default objects, containers and interaction points. Track Baby Book, pictures, songs and voice controls separately. | Test a full care action from input through animation, sound and persistent effects. For every room verify first entry, travel away and back, reload and cleanup. Optional voice support has a capability check and an equivalent on-screen control where practical. |
| 5. Enable deployment | Add a localized tile to the existing chooser and a deployment switch for Babyz. Serve its approved prepared assets and hashed bundles from the same container. Keep Babyz downloads off the other games’ startup paths. | With Babyz enabled, direct navigation, refresh, cache reuse and touch startup pass. With it disabled, the tile is absent and its page and resource routes are unavailable. Exercise both modes against the built image and verify the existing games still start. |

The [chooser server](../../server/shared/game_chooser.py) and [chooser page](../../web/games/chooser.js) are the starting points for routing. The existing root redirect belongs to Petz. Babyz can begin behind a disabled-by-default switch while players continue to use both existing games.

The [web release builder](../../tools/shared/build_web_release.mjs) and [release manifest reader](../../deploy/web_releases.py) handle game entry points explicitly. Add Babyz entries and prefixed chunks to both and retain compatibility with archived two-game releases. Test the [production server](../../deploy/server.py) directly for enabled and disabled page, bundle and versioned chunk requests. Give Babyz backups their own format identifier and reject a different game's archive before changing storage.

## Assets and pull-request tests

Use small, repository-authored resources for every PR, including a toy, a room with two depth layers, an animation, a short sound and a save with an unknown field. Keep original executables, DLLs, voice installers and personal saves outside Git and public CI artifacts. Prepare runtime assets offline from an explicitly approved source; conversion alone does not establish permission to distribute them. Until a distributable asset set is available, the container can exercise the authored fixture and local developers can compare a supplied installation.

The first implementation task is the Nursery resource inventory and its authored decoder fixture. Opening the chooser to players comes after a working care and save loop. See the [fixture migration plan](../testing/fixture-migration.md) for the shared PR and local comparison approach.
