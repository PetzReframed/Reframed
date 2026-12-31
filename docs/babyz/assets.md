# Build the Babyz house

[Documentation](../README.md) | [Babyz](README.md) | [Game asset formats](../formats/README.md)

A fresh checkout contains the [named Babyz files](../../resources/babyz/index.json). You need Python and Node.js to rebuild them. You can play the house without installing the original game.

## Try the house

From the repository root, run the following commands.

```sh
npm ci --ignore-scripts
python -m tools.babyz.assets build
python -m http.server 8080 --bind 127.0.0.1 --directory build/resources/babyz/house
```

Open [the house](http://127.0.0.1:8080/) on the same computer. Use the house button in the Playroom to visit the other rooms. Choose an appearance and name the baby with **Save**. Return to the same address to continue, or use **Back Up** and **Restore** to move to another browser. The prepared house includes the voice controls and fifteen playable records in the Family Room. Serve only the `house` directory.

To make a single file instead, run `python -m tools.babyz.house_browser house.html --voice` and open it in the browser. Choose a new filename. The command rebuilds missing or changed inputs and reuses the verified files between runs. An explicit `--game-dir` or `BABYZ_GAME_DIR` selects a local installation instead. See [house options](prepared-pages.md#prepare-and-open-the-house) to start with an adoption code or a copy of a save. Keep personalized pages private.

## Offer the house in the game chooser

The production image includes the seven-room house and offers it by default when
`PETZ_GAME_CHOOSER=true` (`BABYZ_ENABLED=true`). Open [the chooser](http://127.0.0.1:8000/games/)
and select **Babyz Reframed**. The browser loads the house when you choose it. Saves stay in that
browser. Set `BABYZ_ENABLED=false` in `.env` and run `docker compose up -d` to keep the card marked
**Coming soon**.

### Desktop app and site icons

Windows, macOS and Linux desktop installers (`Babyz-Reframed-*` on [GitHub Releases](https://github.com/PetzReframed/Reframed/releases)) package this same verified stock house with shared voice and interface files ([desktop installers](../setup/ci.md#desktop-installers)).

[`tools/babyz/make_site_icons.py`](../../tools/babyz/make_site_icons.py) writes the site icons under `web/babyz/icons/` from the icon of `Babyz.exe`, and [`tools/babyz/make_desktop_icons.py`](../../tools/babyz/make_desktop_icons.py) generates the desktop application icons under `desktop/icons/`. [`tests.babyz.test_babyz_site_icons`](../../tests/babyz/test_babyz_site_icons.py) checks the site icons with an authored 256-colour icon and compares against `Babyz.exe` when `BABYZ_GAME_DIR` is set.

The [runtime exporter](../../server/petz/runtime_assets.py) takes the stock page, its build
marker and the content-addressed files it references. The container checks the exported
files and their compressed copies under the account that serves the game. The build's
reconstructed source, private saves and unrelated files stay outside the image.

With the packaged house enabled, the server remembers the last three distinct stock
pages by their SHA-256 hashes. It keeps one copy of each referenced asset in
`/data/engine-releases/babyz`. A rollback brings that page back to the front.
When an open tab asks for an earlier file, the server checks its content hash before
sending it. The current page and its compressed files always come from the image.
Older copies of the HTML, saves and separately mounted rooms stay out of this cache.

### Mount a separate build

Set `BABYZ_ENABLED=false` (or leave `BABYZ_ENABLED` unset when mounting `BABYZ_HOUSE_DIR`)
and mount only the stock build's `house` directory.
With [Compose](../../compose.yaml), save this as `compose.babyz.yaml` alongside the
main Compose file.

```yaml
services:
  app:
    environment:
      PETZ_GAME_CHOOSER: "true"
      BABYZ_HOUSE_DIR: /babyz
    volumes:
      - ./build/resources/babyz/house:/babyz:ro
```

Start with `docker compose -f compose.yaml -f compose.babyz.yaml up -d`. Open
[the chooser](http://127.0.0.1:8000/games/) and select **Babyz Reframed**.
The browser loads the house after you choose it. Saves stay in that browser.
The server checks the page against `stock-house.sha256` and verifies each referenced file.
The digest identifies a build. It does not authenticate its publisher. Use only a trusted build.

Disabling the chooser turns off both ways to serve a stock house. The separate `BABYZ_NURSERY_DIR` option serves a prepared page directly at `/babyz/` and
never adds a chooser link. Set only one directory. A prepared page can carry a private save.
Anyone with access to that server can open it by URL.

Rebuild the house and recreate the container together when updating. The browser revalidates
the entry page and reuses unchanged files by their hashes. Reload open tabs after changing the
mount because the server serves only the current house.

## Check the rebuilt house

In **Actions > Check: Browser tests > Run workflow**, choose `babyz-rebuilt-house` in **Browser test suite to run** to test this game on its own. The workflow rebuilds the committed files, runs every resource comparison and plays through the house in Chromium. The browser uses the [same server](../../tests/babyz/check_browser_authored_nursery.py) as the small generated rooms. The [house check](../../tests/babyz/check_built_house.py) makes a new baby, two portraits and a wardrobe on each run. It needs no saved baby or room from an installation.

The container workflow checks the packaged files without a house mount. It checks the
default card and disabled route before enabling Babyz, then checks that turning off the
chooser also hides the stock house. Chromium enters the
house through the chooser by mouse and by touch. After a reload, it reads a module from the
browser cache with networking disallowed for that request and checks its bytes against its filename.

The [resource runner](../../tests/babyz/check_rebuilt.py) discovers the `Rebuilt*Tests` classes.
It fails if a module cannot load, the suite is empty or a comparison skips. Hosted builds pass
`--parallel` to run two independent modules at once. The default runs them one at a time.
The tests generate
their own babies, closet order and room state. They also build the standalone house and check its
room buttons, sound banks and book images. Checks that read the original program's instructions
remain separate. The build contains the script descriptors the game needs, so the resource tests
can still play back the animation data.

## What the build reads

The [source list](../../tools/babyz/assets/stock.json) pins the paths, sizes and SHA-256 hashes of 208 installation files and 15 Reframed scores. Extraction takes the scores from the project, even if the installation contains files with the same names. An installed add-on, a room record, a photo or an adopted baby cannot enter the stock house through folder discovery.

| Folder under `resources/babyz` | Contents |
| --- | --- |
| `rooms`, `toys`, `clothes`, `chests` | Seven rooms, 67 toy modules, 123 garments and three travelling chests |
| `library` | Shared models, scripts, animation data, filmstrips and five sound libraries |
| `program` | Program resources and the command table used to read action scripts |
| `adoption` | The outfit choices used by adoption codes |
| `songs` | Fifteen [CC0 MIDI arrangements](songs.md#reframed-arrangements). For record playback, follow the [music setup](songs.md#rendering-the-songs) and pass the rendered folder to the house command with `--songs`. |

[Extraction](../../tools/babyz/assets/tree.py) uses the [Petz converters](../formats/asset-layout.md). Bitmaps and filmstrip sheets use lossless JPEG XL. Each filmstrip's frame table tells the build how to split the sheet. Six unused case images lack a matching frame table and stay as raw frame bytes. Audio uses FLAC where it saves space and reconstructs the original WAV. Other recordings keep their WAV containers.

[Build](../../tools/babyz/assets/build.py) checks the reconstructed resources, joins module sections and checks the complete module bytes. It reads the program's bitmap data, hand cursors with their hotspots and script descriptors separately. It never recreates or runs `Babyz.exe`. Generated files go under `build/resources/babyz`. The build renders records with the [project instruments](../../tools/babyz/record_instruments.mjs) in a temporary folder. Only the converted recordings are served. Use `--no-bundle` for just the reconstructed inputs, without rendering records. Keep saves outside the build directory.

## Asset bundle

`python -m tools.babyz.assets bundle` ([`tools/babyz/assets/bundle.py`](../../tools/babyz/assets/bundle.py)) writes a content-addressed `babyz-bundle-v1` asset bundle under `build/resources/babyz/bundle` directly from `resources/babyz/`, and `python -m tools.babyz.assets build` writes that `bundle` folder alongside `house`. It needs neither `BABYZ_GAME_DIR` nor external `cjxl` and `flac` encoders, starting Node for [`tools/petz/bundle_formats.mjs`](../../tools/petz/bundle_formats.mjs) only when real PCM WAV or version 14 BDT resources are present.

- **Converted packages inside `PZJF` v2 packets.** Room backdrops, program bitmaps and `FLH` plus `FLM` filmstrip sheets travel as `PZJX` JPEG XL picture packages without PNG intermediates ([converted formats](../formats/converted-formats.md#in-the-bundle-version-2-of-the-byte-file-form)). All nine `BabyzRez` version 14 skeletal models (`BABY` with `BABY.bhd` and all 422 `BABY0` through `BABY421` BDT clips, plus `BUNNY`, `CLOTHES`, `DOLL`, `DROPPER`, `FOODBLOB`, `MILK`, `RATTLE` and `SPOON`) pack their BDT clips as `PZAN` version 1 delta-plane packages where smaller under quality-5 brotli. Tree `.flac` streams and PCM `.wav` resources travel as `PZSF` FLAC packages, while 4-bit IMA ADPCM `.wav` resources stay in their compact original ADPCM `.wav` bytes without 16-bit PCM expansion.
- **Packet layout.** By default (`--no-packets` writes individual items instead), items are grouped into `core` (startup models, scripts, cursors and navigation art), `animations/BABY`, `animations/toys`, per-room `rooms/<slug>` packets for the seven rooms, `clothes`, `toys` and on-demand `sounds/<bank>` packets.
- **Serving and browser loader.** [`server/petz/runtime_assets.py`](../../server/petz/runtime_assets.py) (`--babyz-bundle`) validates and exports `babyz/bundle/` additively beside `babyz_house` (`/babyz/`), [`tools/shared/prepare_http_compression.py`](../../tools/shared/prepare_http_compression.py) writes offline `'babyz-bundle'` gzip and brotli sidecars, and the servers expose `/api/babyz/bundle/manifest.json` (ETag revalidation) and `/api/babyz/bundle/<64-hex>.bin` (`immutable`) when `PETZ_GAME_CHOOSER` and `BABYZ_ENABLED` are enabled. [`web/babyz/bundle.mjs`](../../web/babyz/bundle.mjs) loads and verifies packets with [`web/shared/browser-packet-form.js`](../../web/shared/browser-packet-form.js), slices 8-bit filmstrip sheets from their version-101 FLH tables, and checks WebCrypto SHA-256 digests on every packet and extracted resource. Unit tests: [`test_babyz_bundle.py`](../../tests/babyz/test_babyz_bundle.py) and [`babyz-bundle.test.mjs`](../../tests/babyz/babyz-bundle.test.mjs).

## Check or refresh the assets

`python -m tools.babyz.assets verify` checks the conversions without writing a house. Add `--game-dir "<installation>"` to compare the program resources and the other installation inputs with the supported game. The MIDI files are always checked against the project hashes.

Only a fresh extraction needs that installation and the external encoders. Set `PETZ_JXL_TOOLS` to the directory containing `cjxl` and `djxl` and `PETZ_FLAC_TOOLS` to the directory containing `flac`. Use a separate output directory to review the result.

```sh
python -m tools.babyz.assets extract --game-dir "<installation>" --out build/babyz-import
python -m tools.babyz.assets verify --tree build/babyz-import --game-dir "<installation>"
```

After the build, run `python -m tests.babyz.check_rebuilt build/resources/babyz/source` to check appearance choices, clothing, nursery props, dolls, outlines, live drawing, all twelve blocks, Playroom toys, navigation, record and instrument cues, Back Yard and crib audio, Spoon poses, feeding cues, high-chair layers and Kitchen resources. The runner automatically discovers methods in `Rebuilt*Tests` classes in `tests/babyz/test_installed_*.py`. A failed import, an empty suite or a skipped comparison fails the build. It needs Node.js and the rebuilt files. Save tests create their babies in memory or temporary folders. The [Kitchen](../../tests/babyz/test_installed_kitchen.py) and [Nursery](../../tests/babyz/test_installed_nursery_props.py) tests generate their own room records, including moved furniture, magnets and toys with the same drawing depth. [Generated room files](../../tests/babyz/room_fixture.py) supply the large room layouts, pillows, picture frames, closet order and cabinet contents independently of the house that happens to be on disk. [Room comparisons](../../tests/babyz/test_installed_room_scenes.py) check the five other rooms' modules, toy models, windows and audio, then render their previews and hosted pages with a shared pose library. Checks that inspect original program instructions remain separate.

The [container check](../../.github/workflows/game-container.yml) builds from the committed tree and runs [those comparisons](../../tests/babyz/check_rebuilt.py). It starts the image with its packaged stock house and [visits the seven rooms](../../tests/babyz/check_built_house.py) through the `/babyz/` route. The check changes the baby's name and appearance, seats the baby in the high chair, feeds it with the mouse and restores ZIPs from before and after the meal. In the Nursery it fixes the random draw during the offer so a request for attention cannot take the bottle's place. Once the baby chooses to drink, the test restores the normal draws, follows the baby's mouth with the bottle and checks that the meal survives a reload. At phone size, a touch picks up a baby in the Playroom, moves it and releases it to land and resume play. It switches between two generated babies and verifies that the ZIP restores both babies, the new baby's food preference and the active selection. It takes a Nursery photo and checks its caption in the other baby's book after a rename and restore. It imports a [generated native save](../../tests/babyz/baby_fixture.py) with a dependent, feeds the baby and checks the downloaded copy's meal, portraits and checksums. It moves the Record Player during a song and measures the disc and needle on the moving player. Leaving the Family Room must stop the song. The record must stay on the player after a reload, play again on a right click and stop when lifted. The [authored Kitchen check](../../tests/babyz/check_browser_authored_nursery.py) covers dragging and feeding with a bottle. With the stock house enabled, the browser enters through the game chooser. The container also checks that the disabled route returns 404.

## Bugs

### Port

| Bug | Summary |
| --- | --- |
| [The desktop app framed the house with web-page margins](bugs/port/desktop-window-web-margins.md) | Open the Babyz desktop window at `1024 × 790` and fit the menu bar and `4:3` room on `#202020` without web padding or card borders. |
| [An incomplete Babyz card could replace the wrong part of the chooser](bugs/port/chooser-card-markers.md) | The server leaves the chooser unchanged when the Babyz card markers are missing, repeated or reversed. |
| [A house replacement could break the running game](bugs/port/house-replacement.md) | If a prepared file changes while the server is running, the browser can still load the version verified at startup. |
| [Back Up could fail in a tab left open across updates](bugs/port/long-running-backup.md) | The hosted house loads the ZIP tools on entry so an older tab can still back up a household. |
