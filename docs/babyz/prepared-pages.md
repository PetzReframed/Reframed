# Prepared room and house pages

[Documentation](../README.md) | [Babyz](README.md)

The [stock house build](assets.md) serves all seven rooms together in the browser and in the desktop app without an original installation. The command-line tools below prepare standalone single-room pages, hosted room directories, or private single-baby pages from a local Babyz installation (`BABYZ_GAME_DIR` or `--game-dir`) for development, inspection, and custom room-record imports.

## Prepare and serve a room

To serve a private copy of the playable Nursery, create a parent directory such as `local/host` and run `python -m tools.babyz.nursery_browser local/host/babyz --hosted --game-dir "<Babyz installation>"`. The output directory must be new. Run `python -m http.server 8080 --bind 127.0.0.1 --directory local/host` and open `http://127.0.0.1:8080/babyz/`. The preparer writes the scene and content-hashed scripts, style sheet, PNG images and recordings ([their form](#sounds-of-the-prepared-pages)), and the modules of the storage with the shared backup code and its JSON language catalog ([how the pages load them](storage.md#how-a-prepared-page-loads-the-modules)). The authored browser check uses the same preparer and restricts scripts and styles to same-origin files.

Add `--smaller-layout` for the Nursery's first fill of a window 1000 pixels wide or less, or 680 high or less, on the whole room. Add `--toy-placements "<Babyz installation>/Resource/Keys/Host Nursery's AlpoInfo.lkv"` to place the Nursery's toys where that saved room holds them ([first-entry toy placement](nursery.md#first-entry-toy-placement)).

The production backend accepts an optional `--babyz-nursery-dir`. In a container, mount an approved prepared directory read-only and set `BABYZ_NURSERY_DIR` to its mount path (with `BABYZ_ENABLED=false` so the packaged stock house does not conflict). The backend loads the page and verifies each referenced asset against its SHA-256 filename at startup. Direct navigation to `/babyz/` then serves the prepared scene under the game's content security policy. The page revalidates on reload and hashed resources can be cached for a year. Restart the backend to load a replacement directory. A page prepared with `--saved-baby` includes that baby's name and appearance, so keep personalized pages private.

### Compression

A page prepared with `--hosted` also holds an `http-compression/` folder: gzip and brotli copies of `index.html` and of its scripts, modules, style sheets and JSON files, with their manifest. [`hosted_nursery.py`](../../tools/babyz/hosted_nursery.py) makes them with the tool that makes the game image's copies ([`prepare_http_compression.py`](../../tools/shared/prepare_http_compression.py), kind `babyz`), and it writes brotli only when Node.js is on the path. The files are readable by every user, so the server's non-root user can read them from a read-only mount. The PNG pictures and the WAV and FLAC recordings have no copies: they are compressed already, as the game's own pictures and sounds are, and a recording is answered by byte range, which needs the plain file.

At startup the production backend checks these copies as it checks the game image's: the manifest, each size and SHA-256, and each gzip decoded back ([`compression.py`](../../deploy/compression.py)). A damaged folder stops the start, as a damaged page does. A directory without the folder is served plain. A browser that accepts brotli gets brotli, else gzip, else the plain file, with `Vary: Accept-Encoding` and an ETag for each form. Nothing is compressed on a request, and the folder itself is never served. For a hosted house, `index.html` is a lightweight start page shell ([`start-page.mjs`](../../web/babyz/start-page.mjs)) and the seven-room house markup travels on demand as a content-hashed, brotli-compressed JSON payload ([its size](#size-of-the-house-page), [live-rendered pages](live-drawing.md#the-size-of-the-pages)).

[`test_http_compression.py`](../../deploy/test_http_compression.py) (`BabyzPageTests`) checks the three forms of the page with their ETags, a 304 and a 406, a module sent as gzip with its year-long cache, that a request hashes nothing, that a WAV recording stays plain and answers a byte range, that the folder is not served, that a directory without it is served plain and that a damaged manifest stops the start. [`test_hosted_nursery.py`](../../tests/babyz/test_hosted_nursery.py) checks that the preparer writes the copies, readable by every user, and that the production handler sends them. The [authored browser checks](testing/authored-browser-checks.md) serve their prepared pages through the production handler with their copies, and the [container workflow](../../.github/workflows/game-container.yml) builds and verifies the packaged stock house with its compressed sidecars under `/app/asset-compression/babyz`.

To check an installation-backed Nursery page inside a local container, run `python -m tests.babyz.check_installed_nursery_container --game-dir "<Babyz installation>" --image "<local ready image>"` with a running Docker engine, a ready production image built from the current checkout and Playwright Chromium installed. The probe prepares the playable Nursery in a temporary directory, mounts it read-only, and opens the container through a dynamically assigned loopback port. Chromium verifies the decoded backdrop and its content hash, toggles the left window and checks both windows after reload, then exports and reopens a renamed disposable save. The probe removes its container and generated room on exit.

## Put the baby to bed

The playable Nursery and the house page put the baby to bed in the Nursery's crib. Set `BABYZ_GAME_DIR` to the installation directory, or pass `--game-dir`, and choose a new output path in an existing local directory:

- `python -m tools.babyz.nursery_browser --play-nursery local/nursery.html` writes a self-contained page to open from disk. Carry the baby above the crib and release it there. It glides into the crib, the crib plays one of its seven recordings, and the baby sits behind the crib's front. The line below the room shows its energy, which starts at 50 without a save and [falls during play](feeding.md#the-feeding-loop-in-the-browser). Press the baby near the neck to lift it out.
- To watch a tired baby fall asleep, copy a save with a low energy and prepare the page with the copy: `python -m tools.babyz.care_fields "path/to/adopted.baby" local/tired.baby --energy 20`, then `python -m tools.babyz.nursery_browser --saved-baby local/tired.baby local/tired-nursery.html`. In the crib the baby sits a while, lies down and sleeps, and each completed sleep raises its energy by 2 until it wakes above 95. Lifted asleep it sleeps on in the hand, and let go near the floor it sleeps there. The browser keeps the energy with the baby, so a reload starts from it.
- On the house page, `python -m tools.babyz.house_browser local/house.html`, a baby left in its crib stays in the Nursery when the player goes to another room, and its status can change while the player is away. Leave the [Intercom](sleep.md#the-intercom) out in the Nursery and take a second one from the medicine cabinet in the Clothes Closet to hear the baby giggle, snore or cry.

The rules behind it, and what the pages leave out, are described in [Sleep and the Nursery's crib](sleep.md#the-prepared-pages).

## Prepare and open the Kitchen

The Kitchen tools draw the Kitchen as its first visit leaves it: every door shut, the first-fill toys, the magnets on the refrigerator and one high chair. Set `BABYZ_GAME_DIR` to the installation directory, or pass `--game-dir`, and choose a new output path in an existing local directory:

- `python -m tools.babyz.kitchen_preview local/kitchen.png` writes a PNG to open in an image viewer.
- `python -m tools.babyz.kitchen_browser local/kitchen.html` writes a self-contained page to open from disk.
- `python -m tools.babyz.kitchen_browser local/host/kitchen --hosted` writes the page with content-hashed resources into a new directory. Run `python -m http.server 8080 --bind 127.0.0.1 --directory local/host` and open `http://127.0.0.1:8080/kitchen/`.

Add `--smaller-layout` to any of them for the first fill of a window 1000 pixels wide or less, or 680 high or less. Add `--saved-baby "path/to/adopted.baby"` to the page commands to name and draw that baby as the Nursery does. A Kitchen and a Nursery prepared from the same save keep one baby in the browser, which records the room it was last in ([Babyz browser storage](storage.md)). The rules behind the drawing, and what they leave open, are described in [the prepared Kitchen](kitchen.md#the-prepared-kitchen). Keep files made from an original installation in local storage.

On a Kitchen page, you can supply any combination of these [saved records](kitchen.md#saved-records):

- `--toy-placements "<Babyz installation>/Resource/Keys/Host Kitchen's AlpoInfo.lkv"` places toys in the room.
- `--fridge-placements "<Babyz installation>/Resource/Keys/C Kitchen_Fridge_Cabinet.flm's Sprites.lkv"` fills the refrigerator's nine slots.
- `--freezer-placements "<Babyz installation>/Resource/Keys/C Kitchen_Freezer_Cabinet.flm's Sprites.lkv"` fills the freezer's three slots.
- `--left-cabinet-placements "<Babyz installation>/Resource/Keys/C Kitchen_L_Cabinet.flm's Sprites.lkv"` loads the left cabinet's single slot.
- `--middle-cabinet-placements "<Babyz installation>/Resource/Keys/C Kitchen_M_Cabinet.flm's Sprites.lkv"` loads the middle cabinet's single slot.

## Prepare and open the other rooms

The room tools draw the Attic, Back Yard, Clothes Closet, Family Room or Playroom as its first visit leaves it: the props at rest, the first-fill toys and the toys the room places on every entry. Set `BABYZ_GAME_DIR` to the installation directory, or pass `--game-dir`, name the room with `--room` and choose a new output path in an existing local directory:

- `python -m tools.babyz.room_preview --room "Family Room" local/family-room.png` writes a PNG to open in an image viewer.
- `python -m tools.babyz.room_browser --room "Family Room" local/family-room.html` writes a self-contained page to open from disk.
- `python -m tools.babyz.room_browser --room "Family Room" local/host/family-room --hosted` writes the page with content-hashed resources into a new directory. Run `python -m http.server 8080 --bind 127.0.0.1 --directory local/host` and open `http://127.0.0.1:8080/family-room/`.

`--room` takes `Attic`, `Back Yard`, `Clothes Closet`, `Family Room` or `Playroom`. Add `--smaller-layout` to any of them for the first fill of a window 1000 pixels wide or less, or 680 high or less, and `--saved-baby "path/to/adopted.baby"` to the page commands to name and draw that baby. Every room page prepared from one save keeps the same baby in the browser, in the room it was last opened in. To start with [saved toys](rooms.md#saved-room-records), pass the matching room file with `--toy-placements "<Babyz installation>/Resource/Keys/Host Playroom's AlpoInfo.lkv"`. The rules behind the drawing, and what the prepared rooms leave out, are described in [Prepared rooms](rooms.md#prepared-rooms).

## Prepare and open the house

The house tool puts all seven rooms on one page. It rebuilds the [named assets](assets.md) automatically. To use a local installation instead, set `BABYZ_GAME_DIR` or pass `--game-dir`. Choose a new output path in an existing local directory:

- `python -m tools.babyz.house_browser local/house.html` writes a self-contained page to open from disk.
- `python -m tools.babyz.house_browser local/host/house --hosted` writes the page with content-hashed resources into a new directory. Run `python -m http.server 8080 --bind 127.0.0.1 --directory local/host` and open `http://127.0.0.1:8080/house/`.

Add `--smaller-layout` for the original small-window arrangement in all seven rooms. The button bar starts upright in the top left. You can still move it to any corner. Saved toy positions and the corner you chose take precedence.

For a standalone single-baby page from an adoption code, use `--adoption-code "<your code>" --baby-name "<chosen name>"`. Keep the prepared house with the ZIP from Back Up. Preparing the same code again can give you a different baby. For standalone twin pages, see [preparing both twins](poses-and-saves.md#preparing-both-twins). (In the regular stock house, **Babyz → Adopt with a code** adopts both twins directly into the same household so they can play together with **Play Together**.)

For an existing baby, add `--saved-baby "path/to/adopted.baby"` to name and draw that baby. It has the hair, the eyebrows, the eye color and the freckles of its save and moves about the house as the stock baby does ([the saved appearance](poses-and-saves.md#the-saved-appearance)). The page starts in the room it was left in, which the browser keeps, or in the Playroom, and keeps the same baby as the single room pages prepared from that save. The rules behind travel, and what the page leaves out, are described in [Travel between the Babyz rooms](travel.md#the-prepared-house-page).

Add `--toy-placements-dir "<Babyz installation>/Resource/Keys"` to start the house with its [saved toys](rooms.md#saved-room-records) and all four Kitchen cabinets. A folder with just the files you want to import also works. The other rooms start with their usual toys.

### Size of the house page

Live rendering in the browser replaced the earlier pre-rendered SVG pose view, bringing the hosted house's `index.html` from 18.1 MB down to about 5.85 MB uncompressed and about 1.95 MB with gzip ([the size of the pages](live-drawing.md#the-size-of-the-pages)). The rooms share one pose view, so the baby's data appears once and no room repeats it.

Where SVG shapes are written — for static previews, authored fixtures, and live SVG path output — [`ball_raster.py`](../../tools/babyz/ball_raster.py) encodes each color's one-pixel rows as merged outlines. Consecutive overlapping runs share one outline going down along their right ends and up along their left ends, so a nonzero fill covers the exact same pixels as row-by-row runs. A standalone run keeps the form `h<width>v1h-<width>z`. A primitive of one color is a single path carrying its `data-ball`, `data-line`, `data-face` or `data-paint` attribute, while a multi-color primitive keeps its group. No page script reads those attributes; tests use them to tell primitives apart.

[`test_nursery_props.py`](../../tests/babyz/test_nursery_props.py) pins the outlines of a disc, a ring and runs that touch only at a corner. It also checks that the outlines decode to their exact pixels, that an older path of single runs still decodes, and when a primitive keeps its group.

## Sounds of the prepared pages

Open **General Options** in the house or **Sound Options** on a single room page to change what you hear. **Babyz Sounds On** controls all sound, including songs. **Play Area Sounds** controls the Back Yard recordings, the Kitchen refrigerator compressor and the taps. **Play Sound Effects Only if Front Window** mutes effects when you switch windows or hide the page. A record keeps playing. Switching sound off and on leaves the timing of a tap, song or other recording intact.

The browser saves these [sound settings](rooms.md#sound-settings) under `babyz:sound` and includes them in Back Up. The [sound tests](../../tests/babyz/sound-options.test.mjs) cover changing the switches during playback, switching windows and playing with storage blocked.

A page carries the recordings it plays, the foley of its props and toys and the baby's voice. The preparers decode each from its WAV resource to PCM with [`audio.py`](../../server/petz/audio.py), which expands an IMA or Microsoft ADPCM recording to 16-bit samples. With `PETZ_FLAC_TOOLS` set to the folder of the reference `flac` program ([environment names](../setup/environment.md)), they store each recording as FLAC, the form of the Petz 5 asset tree's PCM sounds, with the same code ([`sounds_flac.py`](../../tools/petz/assets/sounds_flac.py)). `flac -8` writes the stream, and the project's decoder unpacks it and compares it with the PCM WAV before the page takes it. A recording whose stream is not smaller stays a WAV file. FLAC holds the decoded samples exactly and is smaller than PCM WAV, which matters most for the baby's voice ([its size](autonomous-play.md#the-babys-voice)). For an ADPCM recording it holds the expanded samples, so it is not closer to the original sound than the WAV form, and it can be larger than the ADPCM resource.

Without the variable every recording stays a PCM WAV file. A variable that names a folder without the program stops the preparer. The `fixtures` job in the [browser test workflow](../../.github/workflows/browser-tests.yml) installs Ubuntu's `flac` package and sets the variable to its folder. The authored pages use FLAC where it is smaller. That package is not the FLAC 1.5.0 of the Petz 5 asset tree. Its streams have other bytes, which a page does not depend on: the project's decoder gives back the same samples before the page takes a stream. Run without the variable, the same checks prepare WAV recordings.

A page opened from disk holds each recording as a data URL, `audio/flac` or `audio/wav`. A hosted page keeps each different recording once, as a `.flac` or `.wav` file named by its SHA-256 that the browser fetches when it first plays. The production server serves it from the page's own origin as `audio/flac` or `audio/wav`, which the content security policy's `default-src 'self'` admits. The browser plays either form in an `Audio` element. The Family Room's songs are FLAC whichever way the page is prepared ([the prepared Family Room](songs.md#the-prepared-family-room)).

[`test_sound_bank_format.py`](../../tests/babyz/test_sound_bank_format.py) checks on authored recordings that a page without the program carries WAV, that a folder without the program stops the preparer, and, with the project's own encoder, that a tone and an expanded ADPCM recording become FLAC streams holding their decoded samples while a two-sample recording stays WAV. It also checks the files a hosted page keeps of each form. With `BABYZ_GAME_DIR` and `PETZ_FLAC_TOOLS` set, [`test_installed_sound_bank_format.py`](../../tests/babyz/test_installed_sound_bank_format.py) checks that each of the crib's seven recordings becomes a smaller FLAC stream holding the same samples. Run them with `python -m unittest tests.babyz.test_sound_bank_format tests.babyz.test_installed_sound_bank_format`. The authored browser checks start FLAC recordings in the `fixtures` job but do not check that Chromium decodes them, and Safari's playback of an 8-bit FLAC stream has not been tested.
