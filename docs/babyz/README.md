# Babyz Nursery

The Babyz tools prepare the Nursery, the Kitchen and the house's other five rooms from a locally supplied installation, each on its own page or all seven on one page that the player travels through. The browser can animate and pick up one baby, keep the baby and the rooms' settings, back them up and restore them, and export a renamed save. A prepared room can also be served at `/babyz/` through an opt-in production mount.

- [Nursery resources, furnishings and toys](nursery.md) covers the inventory, filmstrips, placement records, sound, prop behavior, and how balls, lines, paint and textures are drawn.
- [Baby poses, actions and saves](poses-and-saves.md) covers pickup, landing, appearance, identity and native save fields.
- [Baby action scheduling and autonomous play](autonomous-play.md) covers the script queue, the planner hand-off after a landing and the fresh-entry goal.
- [Babyz rooms: contents, closets and interaction points](rooms.md) inventories the Attic, Back Yard, Clothes Closet, Family Room and Playroom modules, the closets, the saved room records and which installed content is stock, and describes how the prepared rooms draw them.
- [Kitchen furniture, food storage and high chairs](kitchen.md) covers the Kitchen's doors, cabinets, food closet, microwave, sink, high chairs and first fill, and how the prepared Kitchen draws them.
- [Travel between the Babyz rooms](travel.md) covers the button bar and the house, what leaving and arriving do to the baby and the rooms, the start room, and the house page that puts the seven rooms together.
- [Feeding: high chairs, bottles, spoons and care fields](feeding.md) traces how the baby is seated and fed, what a meal changes and where the care fields are saved.
- [Sleep and the Nursery's crib](sleep.md) traces how the baby is put to bed, falls asleep and wakes, what sleep changes in its energy, how the hand holds a sleeping baby, how it sleeps on the floor and how a baby in its crib stays behind when the player leaves.
- [Toys: the hand, the offer and the baby's play](toys.md) traces how the hand carries the Nursery's and the Playroom's toys, what the baby does when the hand holds a toy out to it, what the game saves of a toy, and which toys the prepared pages carry.
- [The dolls' models](doll-models.md) traces where the original keeps the dolls' ball-and-line models, how it loads and draws them, how they compare with the baby's and Petz 5's models, and what the port's renderer lacks to draw them.
- [Babyz browser storage, Back Up and Restore](storage.md) covers what the pages keep in the browser, the backup archive, the checks of Restore and how the pages load the shared backup code.
- [Voice recognition and the ViaVoice controls](voice-recognition.md) traces what the game needs from IBM ViaVoice, the microphone button, the Voice Rec menu, the words it listens for and how a heard word reaches the baby.
- [Photos and the Baby Book](photos-and-baby-book.md) traces the camera button, what a photo shows, the photo dialog, Auto Save, the Baby Book's file and pages and how a photo gets into a book.
- [Songs and the Record Player](songs.md) traces how the game lists the songs and colours their records, how the record cabinet and the Record Player handle them and how the baby hears them, and how the prepared Family Room renders the songs and plays them.
- [Clothing](clothing.md) traces how the hand puts clothes and diapers on the baby and takes them off, what the baby does when it is dressed, how the changing table and the bath change what it wears, how a new baby gets its clothes and what the game saves.

The [Reframed project board](https://github.com/orgs/PetzReframed/projects/1) tracks the remaining [Babyz issues](https://github.com/PetzReframed/Reframed/issues?q=is%3Aissue+is%3Aopen+Babyz+in%3Atitle).

## Prepare and serve a room

To serve a private copy of the playable Nursery, create a parent directory such as `local/host` and run `python -m tools.babyz.nursery_browser local/host/babyz --hosted --game-dir "<Babyz installation>"`. The output directory must be new. Run `python -m http.server 8080 --bind 127.0.0.1 --directory local/host` and open `http://127.0.0.1:8080/babyz/`. The preparer writes the scene and content-hashed scripts, style sheet, PNG images and WAV clips, and the modules of the storage with the shared backup code and its JSON language catalog ([how the pages load them](storage.md#how-a-prepared-page-loads-the-modules)). The authored browser check uses the same preparer and restricts scripts and styles to same-origin files.

The production backend accepts an optional `--babyz-nursery-dir`. In a container, mount an approved prepared directory read-only and set `BABYZ_NURSERY_DIR` to its mount path. The backend loads the page and verifies each referenced asset against its SHA-256 filename at startup. Direct navigation to `/babyz/` then serves the prepared scene under the game's content security policy. The page revalidates on reload and hashed resources can be cached for a year. Restart the backend to load a replacement directory. Leaving the switch unset keeps both the entry and resource routes unavailable. A page prepared with `--saved-baby` includes that baby's name and appearance, so use authored material for a public deployment.

To check the installation-backed generator and production container together, run `python -m tests.babyz.check_installed_nursery_container --game-dir "<Babyz installation>" --image "<local ready image>"` with a running Docker engine, a ready production image built from the current checkout and Playwright Chromium installed. The probe prepares the playable Nursery in a temporary directory, mounts it read-only, and opens the container through a dynamically assigned loopback port. Chromium verifies the decoded backdrop and its content hash, toggles the left window and checks both windows after reload, then exports and reopens a renamed disposable save. The probe removes its container and generated room on exit. A run with the real installation and image is still pending.

## Put the baby to bed

The playable Nursery and the house page put the baby to bed in the Nursery's crib. Set `BABYZ_GAME_DIR` to the installation directory, or pass `--game-dir`, and choose a new output path in an existing local directory:

- `python -m tools.babyz.nursery_browser --play-nursery local/nursery.html` writes a self-contained page to open from disk. Carry the baby above the crib and release it there: it glides into the crib, the crib plays one of its seven recordings, and the baby sits there, drawn under the crib's front. The line below the room shows its energy, 50 without a save. Press the baby near the neck to lift it out.
- To watch a tired baby fall asleep, copy a save with a low energy and prepare the page with the copy: `python -m tools.babyz.care_fields "path/to/adopted.baby" local/tired.baby --energy 20`, then `python -m tools.babyz.nursery_browser --saved-baby local/tired.baby local/tired-nursery.html`. In the crib the baby sits a while, lies down and sleeps, and each completed sleep raises its energy by 2 until it wakes above 95. Lifted asleep it sleeps on in the hand, and let go near the floor it sleeps there. The browser keeps the energy with the baby, so a reload starts from it.
- On the house page, `python -m tools.babyz.house_browser local/house.html`, a baby left in its crib stays in the Nursery when the player goes to another room, and its status can change while the player is away.

The rules behind it, and what the pages leave out, are described in [Sleep and the Nursery's crib](sleep.md#the-prepared-pages).

## Prepare and open the Kitchen

The Kitchen tools draw the Kitchen as its first visit leaves it: every door shut, the first-fill toys, the magnets on the refrigerator and one high chair. Set `BABYZ_GAME_DIR` to the installation directory, or pass `--game-dir`, and choose a new output path in an existing local directory:

- `python -m tools.babyz.kitchen_preview local/kitchen.png` writes a PNG to open in an image viewer.
- `python -m tools.babyz.kitchen_browser local/kitchen.html` writes a self-contained page to open from disk. Press the baby near the neck and drag to carry it, then release it to let it go. Released above the high chair, the baby is seated. Carry the Milk Bottle to the seated baby's mouth and hold it there to feed it, and the line below the room shows the baby's fullness. Or open the food closet under the microwave, drag the Spoon out, dip it into a food from the refrigerator set down on the floor and hold it at the seated baby's mouth until the baby bites ([the spoon in the browser](feeding.md#the-spoon-in-the-browser)). Press the baby again to lift it out ([the feeding loop in the browser](feeding.md#the-feeding-loop-in-the-browser)).
- `python -m tools.babyz.kitchen_browser local/host/kitchen --hosted` writes the page with content-hashed resources into a new directory. Run `python -m http.server 8080 --bind 127.0.0.1 --directory local/host` and open `http://127.0.0.1:8080/kitchen/`.

Add `--smaller-layout` to any of them for the first fill of a window 1000 pixels wide or less, or 680 high or less. Add `--saved-baby "path/to/adopted.baby"` to the page commands to name and draw that baby as the Nursery does. A Kitchen and a Nursery prepared from the same save keep one baby in the browser, which records the room it was last in ([Babyz browser storage](storage.md)). The rules behind the drawing, and what they leave open, are described in [the prepared Kitchen](kitchen.md#the-prepared-kitchen). Keep files made from an original installation in local storage.

## Prepare and open the other rooms

The room tools draw the Attic, Back Yard, Clothes Closet, Family Room or Playroom as its first visit leaves it: the props at rest, the first-fill toys and the toys the room places on every entry. Set `BABYZ_GAME_DIR` to the installation directory, or pass `--game-dir`, name the room with `--room` and choose a new output path in an existing local directory:

- `python -m tools.babyz.room_preview --room "Family Room" local/family-room.png` writes a PNG to open in an image viewer.
- `python -m tools.babyz.room_browser --room "Family Room" local/family-room.html` writes a self-contained page to open from disk. Press the baby near the neck and drag to carry it, then release it to let it go.
- `python -m tools.babyz.room_browser --room "Family Room" local/host/family-room --hosted` writes the page with content-hashed resources into a new directory. Run `python -m http.server 8080 --bind 127.0.0.1 --directory local/host` and open `http://127.0.0.1:8080/family-room/`.

`--room` takes `Attic`, `Back Yard`, `Clothes Closet`, `Family Room` or `Playroom`. Add `--smaller-layout` to any of them for the first fill of a window 1000 pixels wide or less, or 680 high or less, and `--saved-baby "path/to/adopted.baby"` to the page commands to name and draw that baby. Every room page prepared from one save keeps the same baby in the browser, in the room it was last opened in. The rules behind the drawing, and what the prepared rooms leave out, are described in [Prepared rooms](rooms.md#prepared-rooms).

In the Playroom, press the Rubber Star Ball and drag to carry it, then let go to drop it, or let go while moving it to throw it. It falls, bounces and rolls as the Nursery's ball does, and the browser keeps where it comes to rest, so a reload, and the Playroom of the house page, show it there ([Toys](toys.md#the-prepared-pages)). The Firetruck of the larger layout is carried the same way, and it honks when it is put down gently. The Rattle is carried the same way too. It swings as you carry it, rattles when you move it quickly, and spins when you throw it before it settles back on its side. Press the keys of the larger layout's Floor Piano to play them, and keep pressing while you slide along them to play one after another. Press its top edge to carry it the same way ([the Floor Piano](toys.md#the-floor-piano)). Press the top of the Drum to beat it, and press its lower part to carry it the same way ([the Drum](toys.md#the-drum)). Put the baby down on the floor and hold the ball or the Rattle below its face: after a moment the baby may reach for it and fumble it, so that it falls. The Nursery's ball and Rattle and the house page work the same way ([the offer and the reach on the pages](toys.md#the-offer-and-the-reach-on-the-pages)).

The Family Room plays its records when its page is prepared with the songs rendered. After `npm ci`, set `BABYZ_SOUNDFONT` to the [GeneralUser GS](https://github.com/mrbumpy409/GeneralUser-GS) v2.0.3 instrument set, `GeneralUser-GS.sf2`, render the songs once with `node tools/babyz/render_songs.mjs local/songs`, then add `--songs local/songs` to the Family Room's page commands or to the house tool. Drag a record out of the cabinet and release it slowly over the Record Player to play its song. Drag the record off the player to stop it, or right-click the player to play the song again once it has ended. Release a record slowly over the cabinet to put it back ([the prepared Family Room](songs.md#the-prepared-family-room)).

## Prepare and open the house

The house tool puts the seven rooms on one page, each as its own page prepares it, with one baby. Set `BABYZ_GAME_DIR` to the installation directory, or pass `--game-dir`, and choose a new output path in an existing local directory:

- `python -m tools.babyz.house_browser local/house.html` writes a self-contained page to open from disk. Press the House Navigation button on the bar at the lower left to open the house, then press a room to go there. The baby comes along and appears near the room's left edge, where the original's crawl in from that edge ends.
- `python -m tools.babyz.house_browser local/host/house --hosted` writes the page with content-hashed resources into a new directory. Run `python -m http.server 8080 --bind 127.0.0.1 --directory local/host` and open `http://127.0.0.1:8080/house/`.

Add `--saved-baby "path/to/adopted.baby"` to name and draw that baby. The page starts in the room it was left in, which the browser keeps, or in the Playroom, and keeps the same baby as the single room pages prepared from that save. The rules behind the travel, and what the page leaves out, are described in [Travel between the Babyz rooms](travel.md#the-prepared-house-page).

## Back Up and Restore

Every playable page has **Back Up** and **Restore** buttons below its instructions, with a status line. Back Up downloads what this browser keeps of Babyz as `babyz-player-backup-<timestamp>.zip`: the kept babies as their `.baby` files and the rooms' states. Restore checks a chosen backup whole, refuses a Petz 5 or Oddballz backup, replaces what this browser keeps of Babyz and loads the page again. Neither touches Petz 5's or Oddballz's data. [Babyz browser storage, Back Up and Restore](storage.md) describes the archive, the checks and the limits.

## Authored browser checks

Use small, repository-authored resources for every PR, including a toy, a room with two depth layers, an animation, a short sound and a save with an unknown field. Keep original executables, DLLs, voice installers and personal saves outside Git and public CI artifacts. Prepare runtime assets offline from an explicitly approved source; conversion alone does not establish permission to distribute them. Until a distributable asset set is available, the container can exercise the authored fixture and local developers can compare a supplied installation.

The [authored Nursery browser check](../../tests/babyz/check_browser_authored_nursery.py) serves a small SVG scene at `/babyz/` on a temporary loopback server and loads the Nursery playback and window-state modules over HTTP. Chromium picks up the actor, drags it above the floor and releases it using both mouse and touchscreen input. The check verifies the held pose, drag position and final floor placement through the rendered SVG. It also checks that carrying disables both windows, then opens and closes one window by keyboard or touch and verifies both windows after each reload. Run `python -m tests.babyz.check_browser_authored_nursery` with the test requirements and Chromium headless shell installed. The [Babyz workflow](../../.github/workflows/babyz-nursery.yml) runs it from a clean checkout with authored shapes.

The hosted check also places the baby directly on the floor during pickup, grabs it again before the landing cue, and completes a second landing. Run `python -m tests.babyz.check_browser_authored_nursery --landing-only` for that interaction. It checks the SVG pose, room position, and diaper cue dispatch using the original playback module and two authored landing frames. It then checks that the `babyz-resume-after-held` event follows one update after the final landing frame, and that the pickup during the first landing suppresses it. The same option releases the baby high during a pickup. Copies of the authored held frame provide the rest of the pickup and a two-frame action 19, and the check follows them through the descent, the landing and the resume. The mouse and touch interaction check waits for the resume after its high release. With a fixed random draw in an enlarged room, the same option and the full run also check the goal the resume draws (`check_goal_start`): its first planner frames follow the hand-off one per update, and a pickup during them cancels them ([the goal draw](autonomous-play.md#the-goal-draw)). The stock 26-frame artwork and audible recordings remain part of the installation-backed comparison.

With a supplied installation, `python -m unittest tests.babyz.check_installed_action_scheduler` decodes the queue, landing, planner and release-dispatch instructions cited in [action scheduling](autonomous-play.md) and [pickup and landing](poses-and-saves.md#pickup-and-landing). It needs `BABYZ_GAME_DIR` and the Capstone Python package, and skips without the installation.

Run `python -m tests.babyz.check_browser_authored_nursery --storage-only` for the storage. Chromium keeps an authored baby with full care fields and an open window across a reload, sends a meal through the page's care-field event, backs both up, changes them and restores the backup, then refuses another game's backup and a truncated archive without writing ([what it covers](storage.md#checks)).

The authored workflow exercises the red picture frame with a real file chooser and an authored indexed BMP. The probe holds the baby to check the frame’s free-hand requirement, releases the baby, chooses a one-pixel red photo, then samples the displayed mat, border and picture pixels before and after reloading the room. Run `python -m tests.babyz.check_browser_authored_nursery --picture-only` for this case. The fixture covers browser decoding and PNG restoration under the production content security policy. The room-palette mapping and native frame artwork have separate checks.

Run `python -m tests.babyz.check_browser_authored_nursery --kitchen-only` for the Kitchen's feeding. It serves an authored Kitchen with a high chair seat, two frames for each of the chair's actions and a bottle through the same production handler. Chromium drops the baby above the seat, follows the frames of the seating, picks up the bottle and holds it at the baby's mouth until the suckle actions start, and checks the first meal's `babyz-care-fields` event and the fullness shown. It then takes the bottle away, checks the return to the seated action and lifts the baby out with its chair pickup. The full run includes this case. The stock frames, recordings and the chair's turn remain open, as [the feeding loop in the browser](feeding.md#the-feeding-loop-in-the-browser) lists.

Hosted Chromium checks the same backdrop assertion with an authored two-pixel PNG. Both browser probes hash the exact image response that Chromium decoded and check its dimensions, URL and ETag. The authored case also verifies the two decoded colors. The focused HTTP fixture checks conditional revalidation with `python -m unittest tests.babyz.test_hosted_nursery.HostedNurseryTests.test_backdrop_url_and_conditional_response_identify_the_served_png`.

## Bugs

### Original

| Bug | Summary |
| --- | --- |
| [A spoonful loses the flavor of its food](bugs/original/a-spoonful-loses-the-flavor-of-its-food.md) | The bite empties the spoon before it reads the flavor it gives the Food Blob, so every spoonful counts as flavor 13. |
| [A closed house carries out its last choice](bugs/original/a-closed-house-carries-out-its-last-choice.md) | A house closed before the count of a chosen room ran out moves the player there once it is opened again. |
| [A sleeping baby never takes its third sleep pose](bugs/original/a-sleeping-baby-never-takes-its-third-sleep-pose.md) | Both draws that choose the sleep of action 576 test a percentage below 0, so a baby never sleeps in that pose. |
| [An offered big noisy toy never starts the music goal](bugs/original/an-offered-big-noisy-toy-never-starts-the-music-goal.md) | The offer test reads a big toy's nice noisy adjective and drops the value, so it always picks goal 23 and never goal 22. |
| [A Floor Piano lifted by a key ignores the next press](bugs/original/a-floor-piano-lifted-by-a-key-ignores-the-next-press.md) | A press on its top edge plays the key under it and lifts it, and nothing stops the key, so after the drop the next press on that key plays nothing. |
| [The photo limit warning names one photo too many](bugs/original/the-photo-limit-warning-names-one-photo-too-many.md) | Auto Save keeps 256 photos by default, and its warning says that no more than 257 can be saved. |
| [The Red Sunglasses' sound list has the Black Sunglasses' name](bugs/original/the-red-sunglasses-sound-list-has-the-black-sunglasses-name.md) | The garment asks for `Sounds_Clot_GlassesSun_Red.txt`, but its module holds the list as `SOUNDS_CLOT_GLASSESSUN_BLACK`, so the game finds no sound list for it. |

### Port

| Bug | Summary |
| --- | --- |
| [The baby was drawn back to front](bugs/port/the-baby-was-drawn-back-to-front.md) | The room pose drew the deepest balls last, so the back of the head covered the face. |
| [A keyboard lift left the Floor Piano's keys playing](bugs/port/a-keyboard-lift-left-the-floor-pianos-keys-playing.md) | Enter or Space lifted the piano while a press played its keys, and the press went on playing them on the lifted piano. |
