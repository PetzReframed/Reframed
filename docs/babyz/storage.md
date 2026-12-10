# Babyz browser storage, Back Up and Restore

The prepared room pages, the Nursery, the Kitchen and the five rooms of [the prepared rooms](rooms.md#prepared-rooms), and the [house page](travel.md#the-prepared-house-page) that holds all seven, keep a played baby in the browser: its save as last saved, the room it is in and the states the rooms keep. Back Up downloads all of it as one ZIP in the container that Petz 5 and Oddballz back up into, and Restore puts such a ZIP back. This page describes the names the pages use, what a page does with its baby on load, the archive, the checks of Restore, how the pages load the shared modules and what is not established.

## What the browser keeps

Every name starts with `babyz:`, in the page's `localStorage`. Petz 5's names start with `petz-` and Oddballz's with `oddballz.`, so the three games share the browser's storage for the site and tell their data apart by name alone.

| Name | Value | Written by |
| --- | --- | --- |
| `babyz:baby:<id>` | `{"version":1,"room":"Nursery","save":"<base64>"}`: the baby's `.baby` file as last saved and the room it is in: `Nursery`, `Kitchen`, `Attic`, `Back Yard`, `Clothes Closet`, `Family Room` or `Playroom` | [`storage-page.mjs`](../../web/babyz/storage-page.mjs) through [`storage.mjs`](../../web/babyz/storage.mjs) |
| `babyz:Nursery:window:<window>`, with `:import:<state>` for a room prepared with `--window-settings` | `1` for an open window, `0` for a closed one | [`window-state.mjs`](../../web/babyz/window-state.mjs) |
| `babyz:Nursery:picture:red<frame>`, with `:import:<SHA-256>` for a frame prepared with `--frame-picture` | the picture's inset as a PNG data URL | [`picture_frame.mjs`](../../tools/babyz/picture_frame.mjs) |
| `babyz:<room>:toy:<id>`, with `:<placement>` for a toy prepared from saved records: the Nursery's ball, Intercom and Rattle and the Playroom's ball, Firetruck, Rattle, Floor Piano and Drum | `{"rect":[left,top,right,bottom],"friction":…,"elasticity":…}`, where the toy came to rest ([saved effects](toys.md#saved-effects)) | [`intercom.mjs`](../../web/babyz/intercom.mjs) |
| `babyz:Family Room:record-colors` | `[["<song>.mid",<colour>],…]`: the songs of the record cabinet in its order, each with the number of its record's colour, as the original keeps its `Record Color Table` ([the prepared Family Room](songs.md#the-prepared-family-room)) | [`records.mjs`](../../web/babyz/records.mjs) |
| `babyz:area` | the room the player is in on the house page, which a reload starts in, as the original keeps it under `Oberon's Area` | [`house-travel.mjs`](../../web/babyz/house-travel.mjs) |

The `<id>` of a baby is the SHA-256 of the save its page was prepared with (`--saved-baby`). All pages prepared from one save therefore share one baby, and a page prepared from another save has its own. The value holds the whole file: the name and child type of the header, the appearance caches, the care fields, the portraits and every byte no reader of this project understands. Each name other than a baby's is a room's state, and these are what a backup calls the rooms. The reference installation's adopted save has 67,752 bytes, which take 90,336 characters in base64. The three games share the browser's storage allowance for the site.

A restore leaves one more name for the page that loads next, `babyz:restore-notice` in the tab's `sessionStorage`. The page shows it once and removes it. It is no part of a backup.

## The baby on a page

The preparer writes the save it was given into the page as a data block (`babyz-saved-baby`, its `id` and the file in base64) beside the storage controls. When the page loads ([`bindBabyzStorage`](../../web/babyz/storage-page.mjs)):

- If the browser keeps a baby under the page's id and it is the same baby, with the same name and child type, the page takes that save. It records the page's room when the baby was last in another one.
- If it keeps none, the page keeps the save it was prepared with, in its own room.
- If the kept value cannot be read, or holds another baby, the page shows the baby it was prepared with and keeps nothing of it. The value stays as it is until a restore replaces it.
- If the page cannot use the browser's storage (a page opened from disk in a browser that refuses storage to files), it says so and offers neither Back Up nor Restore.

The status line beside the buttons then says `<name> is kept in this browser, in the Nursery.` with the saved name. A page prepared without `--saved-baby` keeps no baby and still backs up the rooms. The page draws the baby from the appearance it was prepared with: the kept save decides what is saved, and the browser does not draw a baby from a save.

On the house page a `babyz-room-enter` event on the document, with `detail` `{room}`, keeps the baby in that room. The travel between the rooms sends it as the player arrives ([Travel between the Babyz rooms](travel.md#the-prepared-house-page)).

## Saving what a meal changes

A `babyz-care-fields` event on the document, with `detail` holding any of `energy`, `fullness`, `fatness` and `lastMealTime`, keeps the page's baby with those care fields. This is how the feeding loop of [Feeding](feeding.md) can save what a meal changes. [`care-fields.mjs`](../../web/babyz/care-fields.mjs) is the browser's copy of the [care-field tool](feeding.md#reading-and-changing-the-care-fields): it reads energy, fullness, fatness, age, all nine brain values, the time of the last meal and the time of the last save at the offsets of [Care fields in the save](feeding.md#care-fields-in-the-save), checks the save as the reader does, and writes a copy whose body checksum at `0x31e` and header checksum at `0x31c` follow the changed bytes. Energy, fullness and fatness take whole numbers from 0 to 100, as `XBrain::SetVal` keeps them, and the meal time takes whole seconds from 0 to 2,147,483,647. The tool and the browser write all four. The feeding loop sends what a meal changes, and the crib and the hand send the energy that [sleep changes](sleep.md#what-sleep-changes). A value outside those bounds, an unknown field or a save that ends before its brain values is refused in the status line, and the kept save stays as it was.

On load the page puts the kept save's fields on the Kitchen's care line, `#baby-care`, and on the Nursery's energy line, `#baby-energy`, which also keeps brain value 3, so the next meal or sleep adds to what the last one left.

The browser writes the time of the last save in whole Unix seconds when it first keeps a baby with care fields, saves a care change or records a room change. On load it compares the current time with the timestamp in the kept or supplied save. More than 180 minutes restores energy to 100 and saves the rested baby. Exactly 180 minutes leaves its energy alone. The timestamp measures time since the last write, so time spent on an open page without a save also counts. These rules reproduce the elapsed-time energy branch of `LoadBabyBiorhythms` and the timestamp of `BabySprite::SavePetzInfo`. The original's shell flags and other brain changes on load are described under [care fields in the save](feeding.md#care-fields-in-the-save).

## Back Up

**Back Up** loads [`backup.mjs`](../../web/babyz/backup.mjs) at its first press, makes the backup and starts its download, `babyz-player-backup-<timestamp>.zip`, with the timestamp of the [other games' backups](../interface/backup-and-restore.md#backing-up-and-restoring). The line then says "The download has started. Keep the file outside this browser." Each item is an ordinary file, so any unzip tool opens it:

| In the ZIP | What it is |
| --- | --- |
| `backup.json` | The list Restore uses: `{"format":"babyz-player-backup","version":1,"babies":[…],"settings":{…}}` |
| `Babyz/Babies/<id>.baby` | A kept baby as last saved, byte for byte, the file the original game reads. Its `babies` entry is `{"key","id","size","room"}`: the name it is kept under, the file's SHA-256, its size and its room |
| `Babyz/Settings/storage.json` | The rooms' states, `{"format":"babyz-browser-settings","version":1,"entries":[[key,value],…]}` in key order. Its `settings` entry gives the member's SHA-256, size and key count |

A section with nothing in it has neither an entry nor a member. A kept baby whose value cannot be read is left out, the line counts it, and it stays in the browser as it is. With nothing to back up, the line says so and no file is made. The format is the game's mark in the shared table (`GAME_BACKUP_FORMATS.babyz` in [`browser-backup-core.js`](../../web/shared/browser-backup-core.js)), and the archive is written by the shared writer (`createBackupArchiveWriter` in [`browser-file-backup.js`](../../web/shared/browser-file-backup.js)): members stored without compression, `backup.json` first, fixed times.

## Restore

**Restore** opens a file chooser for a ZIP. The whole archive is checked before anything is written. `openGameBackupArchive` of the shared core reads it under Babyz's member rule and tells another game's backup apart by its mark:

- A Petz 5 backup is refused with "This is a backup of Petz 5, not of Babyz. Restore it in Petz 5, with File > Restore... there.", an Oddballz backup in the same words with Oddballz, any other archive with "This file is not a Babyz backup.", and a file that is not a readable ZIP with the container's sentence.
- `backup.json` must have exactly its fields, version 1, and at least one of the two sections. A later version is refused with "This backup was made by a newer Babyz page than this one."
- The members must be exactly the ones the list names, before any member is read. Each baby must have its stated size and SHA-256 and pass the save reader's checks (header version and checksum, body checksum, portrait framing). Each entry must name a SHA-256 in lower case, once, and a room of a page.
- The settings member is checked by the shared `readBackupSettingsMember`: its size and SHA-256, its format and that every name is a room's state of Babyz, once. A baby's name or another game's name in it refuses the backup.
- A backup holds at most 16 babies of 1 MiB each and 256 room-state names in a member of 1 MiB.

The page then replaces every `babyz:` name as one set, through the shared `createBackupSettingsStore`: the backup's babies, or the ones this browser keeps when the backup has none, and the backup's room states, or the ones this browser keeps when it has none. A write the browser refuses (its storage allowance) puts the previous names back, and the line gives the browser's reason. After a restore the page loads again and says what was restored, for example "Restored 1 baby and the rooms." Restore asks no question first.

## Kept apart from Petz 5 and Oddballz

| | Petz 5 | Oddballz | Babyz |
| --- | --- | --- | --- |
| `localStorage` names | `petz-native.application.v1:…`, `petz-native.application.v1-files:…`, `petz-port.…` and the other `petz-` names | `oddballz.…` | `babyz:…` |
| Databases (IndexedDB) | names that start with `petz-` | names that start with `oddballz.` | none |
| Backup mark | `petz-player-backup` | `oddballz-player-backup` | `babyz-player-backup` |

- Petz 5's Reset game removes its databases and settings by name and never lists the site's names. Its settings backup and restore take only its prefixes. Oddballz's reset and settings take only `oddballz.` names ([Oddballz keeps its own data](../oddballz/page-and-storage.md#oddballz-keeps-its-own-data)).
- Babyz's backup, restore and reset (`resetBabyzStorage` in [`storage.mjs`](../../web/babyz/storage.mjs)) take only `babyz:` names. A name such as `babyz.other` is not Babyz's. The prepared pages have no button for the reset.
- Petz 5's Restore refuses a Babyz backup before the game closes, with its container's sentence about an unexpected ZIP path, and Oddballz's with "This file is not an Oddballz backup." Neither names Babyz.

## How a prepared page loads the modules

The storage controls and Back Up and Restore are modules that import other modules: the save reader, the care fields, and the shared backup core with its static imports, which bring the Local Files cores, the picture and sound packers, `fflate` and the English language catalog. A prepared page is one file, so [`page_modules.py`](../../tools/babyz/page_modules.py) gives it an import map before its first module. Each module of the graph is a `data:` URL under a bare name (`babyz-module/<path below web/>`), and each relative specifier that names a module of the graph is renamed to that name. Only static imports are followed, and a dynamic import outside the graph stays as it is: the picture codecs the packers load on demand are never reached by these pages. The renaming form joins the same map, so the page and the storage share one instance of the save reader.

The hosted writer ([`hosted_nursery.py`](../../tools/babyz/hosted_nursery.py)) turns the map into files named by the SHA-256 of their content, writing each module after the modules it names, and the page's inline modules name those files. The content security policy refuses inline import maps and `data:` scripts, and the production mount serves only the files the page names, so a JSON data block (`data-page-modules`) lists them in the map's place, and the mount serves the language catalog as `application/json`. Two modules that import each other cannot be named by their content, and the writer refuses them.

The map adds the graph's sources, about half a megabyte with the English catalog as the largest part, to every playable page: a third more in base64 in a page opened from disk, and separately cached files in a hosted one, which a browser fetches at the first press of Back Up or Restore.

## Checks

- [`babyz-storage.test.mjs`](../../tests/babyz/babyz-storage.test.mjs) reads and writes the care fields of authored saves with one and two portraits, a second `pfmagic2` marker inside the body and unknown header bytes, and checks the bytes a copy changes and the values and saves it refuses. It keeps and reads babies, in the Family Room as in the Nursery, refuses a room that is not one of the house's and unreadable values, and resets only Babyz's names. On a document model of the page's controls it checks the first visit, a reload, the other room, the care-field event, an unusable kept baby, missing storage, and a Back Up and Restore round trip through the real backup module. Run it with `node --test tests/babyz/babyz-storage.test.mjs`.
- [`babyz-backup.test.mjs`](../../tests/babyz/babyz-backup.test.mjs) reads the archive with an independent ZIP reader and checks its members and lists, restores it into another browser's names, refuses other games' backups and archives that disagree with their list or hold a damaged save without a write, keeps a section the backup lacks, puts the names back after a refused write, and runs Petz 5's reset, Oddballz's reset, both games' settings restores and both games' Restore against Babyz's names. Run it with `node --test tests/babyz/babyz-backup.test.mjs`.
- [`nursery-crib.test.mjs`](../../tests/babyz/nursery-crib.test.mjs) keeps the energy of a `babyz-care-fields` event and checks that a reload puts it and brain value 3 on the energy line. Run it with `node --test tests/babyz/nursery-crib.test.mjs`.
- [`house-travel.test.mjs`](../../tests/babyz/house-travel.test.mjs) starts the house page in the Playroom without a kept room and in a kept one, keeps the room the player arrives in under `babyz:area`, and keeps the authored baby in the Back Yard when the player arrives there. Run it with `node --test tests/babyz/house-travel.test.mjs`.
- [`records.test.mjs`](../../tests/babyz/records.test.mjs) keeps the Family Room's song table under `babyz:Family Room:record-colors`, keeps the order and colours of a kept table and drops its malformed entries, writes the table only when it changes, and still colours the records when the browser refuses its storage. Run it with `node --test tests/babyz/records.test.mjs`.
- [`test_page_modules.py`](../../tests/babyz/test_page_modules.py) builds an authored module tree and checks the graph, the renamed specifiers, the data URLs, the hosted files and their names, the refusal of a cycle, and that the room modules reach the shared code only through bare names. Run it with `python -m unittest tests.babyz.test_page_modules`.
- The [authored browser check](../../tests/babyz/check_browser_authored_nursery.py) serves the authored Nursery through the production handler. With `--storage-only` Chromium keeps the authored baby and an open window across a reload, sends a meal through the event, backs up, changes the meal and the window, restores the backup, and checks the kept save with the Python care-field reader. It then refuses a Petz 5 backup, an Oddballz backup and a truncated archive without a write. [`test_hosted_nursery.py`](../../tests/babyz/test_hosted_nursery.py) fetches every module file the hosted page lists and checks its SHA-256 and media type.

## Not established

- Opening a kept, changed or backed-up save in the original game. [Feeding](feeding.md#not-established) lists the same limit for the care-field tool.
- Type 2 drift during play and the other brain changes on load.
- Two tabs of one page each keep their own copy of the baby, and the later change of a care field wins. Restore does not stop another open tab from writing afterwards.
- No browser check opens a page from disk: its import map of `data:` modules is checked by the Python test alone, and the browser check runs the hosted files in Chromium. Firefox and Safari were not checked. The pages with an installation-backed baby and the production container were not run with these modules.
- How close a real household comes to the browser's storage allowance was not measured.
