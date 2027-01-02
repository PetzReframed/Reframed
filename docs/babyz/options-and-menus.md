# Menus, General Options and options windows

[Documentation](../README.md) | [Babyz](README.md)

The Babyz Reframed house shares the classic Windows menu bar, dropdown organization and draggable options panels of Petz Reframed and Oddballz Reframed ([`classic-menubar.mjs`](../../web/babyz/classic-menubar.mjs), [`classic-ui.mjs`](../../web/babyz/classic-ui.mjs), [`options-panels.mjs`](../../web/babyz/options-panels.mjs)). Every menu and options window keeps the house simulation running underneath unless you choose **Pause** in **General Options** or **Debug Options**.

## Menu bar

Press `M` (or the key chosen in **Options > Keybind Options...**) while the room is focused to hide or show `#house-toolbar` ([`browser-menu-bar-gear.js`](../../web/shared/browser-menu-bar-gear.js)). The right end of the bar holds the optional **FPS / TPS** rate readout, the desktop **Restart** button when a downloaded update is ready, **Download a backup of your Babyz** and **Full screen** (which move to the outside-room touch bar on phone screens).

| Menu | Items |
| --- | --- |
| **File** | **File Manager...**, **Picture Gallery...**, **Baby Book...** \| **Back Up...**, **Restore...** \| **Download Adoption...**, **Restore This Baby from ZIP...**, **Download .baby**, **Download with New Picture...**, **Export .baby...** \| **Exit** (desktop app) |
| **Options** | **General Options...**, **Sound Options...**, **Voice Commands...** (when the voice engine is available, including **Practice...**), **Behavior Options...**, **Keybind Options...**, **Online Options...** (hosted web and desktop) \| **Debug Options...** \| **Clean Up Toyz...** |
| **Babyz** | `<Baby Name>` quick-switch rows (with `✓` on active and playing babies) \| **Create a Baby...**, **Play Together...**, **Grandma's House...**, **Rename Baby...** |
| **Tools** | **Toy Case...** (when the Petz Reframed Carrying Case is active) |
| **Scene** | Room-specific ambient and visitor toggles plus per-room **Turn Off Bubbles** |
| **Web** | **Reframed**, **GitHub**, **Discord** \| **Choose Another Game** (hosted web) |
| **Help** | **Babyz Help...**, **Report a Bug...** (hosted web and desktop) \| **Welcome...** (hosted web and desktop) \| **About...**, **Licence...** (hosted web and desktop), **Babyz Guide** \| **Check for Updates** (desktop app) |

Empty groups hide their separators automatically.

## Clean Up Toyz

**Options > Clean Up Toyz...** (`#house-cleanup`) asks before putting away loose toys in the active room and offers the same two retention checkboxes as Petz Reframed:

- **Keep Items Hung On Walls** (`#house-cleanup-keep-walls`): Leaves wall-mounted picture frames and the hanging Cuckoo Clock on the wall when ticked, or returns them to their supply closets when unticked.
- **Keep Items On Ledges** (`#house-cleanup-keep-ledges`): Leaves loose toys, utensils, food containers and records resting on the room's short shelves and ledges ([ledges and adjacency regions](rooms.md#ledges-and-adjacency-regions)) in place when ticked.

Your checkbox choices save under `babyz:cleanup-options` when you confirm **Clean Up** (and clear from storage when both are unticked). **Cancel** is focused first so an accidental Enter press leaves the room untouched.

## General Options

Open **Options > General Options...** (`#house-options`, built by [`nursery_browser.py`](../../tools/babyz/nursery_browser.py) and wired by [`house-travel.mjs`](../../web/babyz/house-travel.mjs) and [`options-panels.mjs`](../../web/babyz/options-panels.mjs)). Controls are arranged into two columns of group boxes on desktop and a single column on narrow screens. Empty groups hide when their feature is unavailable on a standalone page. Changes take effect live as you adjust each control; **OK**, the title-bar `X` and Escape keep changes, while **Cancel** restores the values that were active when the window opened.

- **Gameplay**: **Game Speed** (`Pause`, `0.5×` through `3×` for the current session via [`game-speed.mjs`](../../web/babyz/game-speed.mjs)) and **Draw Name Tags On Babyz** (`babyz:name-tags`, drawn over the active room with [`browser-name-tags.js`](../../web/shared/browser-name-tags.js)).
- **Help**: **Show On-Screen Tips** (`babyz:tips`) and **Show Voice Command Feedback** (`babyz:voice-feedback`, a floating top-center toast showing words heard by the speech engine).
- **Camera**: **Auto Save Photos** (`babyz:petz-port.photo-auto-save`, shown when Picture Gallery storage is available).
- **Display**: **Show FPS / TPS Overlay** (`babyz:petz-port.fps-overlay`, [`browser-rate-overlay.js`](../../web/shared/browser-rate-overlay.js)).
- **Intro**: **Skip The Intro** (`babyz:skip-intro`, defaulting to on in the desktop app and off in the browser). **Help > Welcome...** still opens the Welcome window at any time.
- **Backups**: **Backup Reminders** (`babyz:backup-reminders`, [`browser-backup-reminder.js`](../../web/shared/browser-backup-reminder.js)). Downloading a backup from **File > Back Up...** or the toolbar icon restarts the reminder timer.
- **Choose A ToyChest**: Switches live between the Frog, Hippo and red Chest styles (transferring packed toys immediately), or toggles **Use Petz Reframed Carrying Case** and **Petz Door Locked**. Carrying Case skin selection and button colors live in **File > File Manager... > Skinz** and share the same settings store with Petz Reframed.

## Sound Options

**Options > Sound Options...** ([`sound-options.mjs`](../../web/babyz/sound-options.mjs), [`browser-options-panels.js`](../../web/shared/browser-options-panels.js)) replaces the three legacy sound checkboxes on the house page while standalone single-room previews keep their inline `<details class="sound-options">` block. Existing `babyz:sound` preferences migrate once into `babyz:sound-output` and `babyz:petz-port.background-mute`.

- **Volume Levels**: **Master Volume**, **Babyz Volume** (baby voices, script cues, held scuffles and the Nursery Intercom), **Toys And Effects Volume**, **Ambience Volume** (running water, refrigerator hum and outdoor Back Yard recordings), **Music Volume** (including Web Audio MIDI records in [`record-audio.mjs`](../../web/babyz/record-audio.mjs)) and **Interface Volume** (corner bar, house map and camera shutter). Each slider runs from 0% to 100% and steps by 1% on mouse-wheel scroll.
- **Mute** and **Mute When The Game Is In The Background** silence playback without losing active loop positions.
- Changes preview live. **OK**, the title-bar `X` and Escape keep changes, while **Cancel** restores only the controls touched during that visit.

## Behavior Options

**Options > Behavior Options...** ([`behavior-options.mjs`](../../web/babyz/behavior-options.mjs)) controls which autonomous goals babies can start in [`entry-playback.mjs`](../../web/babyz/entry-playback.mjs) and how long absences are handled in [`storage-page.mjs`](../../web/babyz/storage-page.mjs).

- **Goals**: Lists autonomous goals in alphabetical order with **Enable All** and **Disable All** buttons above a scrolling list. Core care and player-teaching goals (**Drink Bottle Or Medicine**, **Eat**, **Idle**, **Sleep** and **Word Lesson**) remain ticked and disabled, with `?` info boxes explaining why. Player-placed furniture and toy drops still work when autonomous goals are unticked.
- **Started By The Game**: Lists automatic reactions (**Dance To Music**, **Investigate Unfamiliar Toy**, **React To Clothing**, **React To Scolding** and **React To Sound**) so players can keep clothes on or play music without interrupting play.
- **Extra Options** (`(Reframed)`): **Prevent Illness While Game Is Closed** (`babyz:prevent-offline-illness`) stops new colds and chicken pox from starting during absences over 180 minutes, and **Prevent Hunger And Tiredness Drift While Game Is Closed** (`babyz:prevent-offline-drift`) preserves saved fullness and energy across long absences.

## Keybind Options

**Options > Keybind Options...** ([`keybind-options.mjs`](../../web/babyz/keybind-options.mjs)) remaps physical keyboard shortcuts stored under `babyz:keybinds`:

- **Take A Photo / Open Camera** (default `Space`, [`camera.mjs`](../../web/babyz/camera.mjs))
- **Show Or Hide The Menu Bar** (default `M`)
- **Drive Toy Forward**, **Drive Toy Backward**, **Steer Toy Left** and **Steer Toy Right** (defaults `Up Arrow`, `Down Arrow`, `Left Arrow` and `Right Arrow`, [`toy-car.mjs`](../../web/babyz/toy-car.mjs))

Duplicate assignments are refused with a clear conflict message. **Reset Defaults** restores all six bindings, and **Cancel** rolls back changes from the current session of the panel.

## Scene menu

The **Scene** menu ([`scene-options.mjs`](../../web/babyz/scene-options.mjs)) shows switches relevant to the current room alongside **Turn Off Bubbles**:

- **Disable Butterflies** (`babyz:scene:disable-butterflies` in the Nursery, Attic, Family Room, Playroom and Back Yard, [`butterflies.mjs`](../../web/babyz/butterflies.mjs))
- **Disable Bunny** (`babyz:scene:disable-bunny` in the Back Yard, [`back-yard.mjs`](../../web/babyz/back-yard.mjs))
- **Disable Outdoor Noises** (`babyz:scene:disable-yard-noises` in the Back Yard, silencing outdoor machines, distant dog barks and ambient yard clips)
- **Disable Leaking Faucet** (`babyz:scene:disable-faucet-drip` in the Kitchen, skipping the shutoff drip in [`kitchen-sink.mjs`](../../web/babyz/kitchen-sink.mjs))
- **Disable Refrigerator Hum** (`babyz:scene:disable-fridge-hum` in the Kitchen, stopping periodic compressor cycles in [`kitchen-fridge.mjs`](../../web/babyz/kitchen-fridge.mjs))
- **Turn Off Bubbles** (`babyz:bubbles-off`, saved independently for each of the seven rooms)

## Online Options, Help dialogs and Debug Options

- **Options > Online Options...** and **Help > Report a Bug...** ([`reports-page.mjs`](../../web/babyz/reports-page.mjs), [`browser-error-report.js`](../../web/shared/browser-error-report.js), [`crash_reports.py`](../../server/shared/crash_reports.py)) configure crash and bug report uploads (plus **Desktop Updates** in the desktop app) and submit `Game: Babyz` reports with optional household backup ZIP attachments while redacting `.baby` filenames and custom room names.
- **Help > About...** and **Help > Licence...** ([`help-dialogs.mjs`](../../web/babyz/help-dialogs.mjs)) present the **Babyz Reframed** and **Babyz Original** credits boxes and the project's open-source licence notices (`/content/licence.md`).
- **Options > Debug Options...** ([`debug-options.mjs`](../../web/babyz/debug-options.mjs), [`browser-debug-geometry-frames.js`](../../web/shared/browser-debug-geometry-frames.js), [`browser-debug-region-outlines.js`](../../web/shared/browser-debug-region-outlines.js)) provides **Pause**, **Resume**, **Step One Tick** (advancing the virtual 30 ms simulation clock by one update), **Refresh Diagnostics**, **Copy Diagnostics** (omitting baby names and private save data), **Show Backup Reminder Now**, **Show Phone Controls** (forcing the shared phone touch bar on or off for the current session), **Show Room Boundaries And Hitboxes** (a live color-coded canvas overlay shared with Petz Reframed showing the room viewport and stepped `.SRF` floor horizon, merged planting, wall-hanging, magnet and window-flight regions, room ledges, tall furniture seats, closet, refrigerator, freezer, cabinet and Petz Carrying Case shelf cells and controls, interactive faucets, windows, fireplace switch and diaper pail, and live moving toy, rabbit and spherical baby pickup hit-balls with non-overlapping measured labels and leader lines), and **Reset Game** (**Reset Rooms And Settings, Keep Adopted Babyz** or **Reset Rooms And Settings, Delete All Saved And Imported Babyz**).
