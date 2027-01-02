# The Scene menu

[Documentation](../../README.md) | [Interface](README.md)

The Scene menu holds options for the current room, including mouse holes, cockroaches and waves.
Mouse and cockroach activity can be enabled in every playable room. Rooms retain their original defaults
until their individual choices are changed. See [Options and window checks](../testing/options-and-windows.md#the-scene-menu)
for component-test coverage and its limits.

## The menu

Scene is a port addition. It has no menu behind it in the game's resources and its rows send the game's window
procedure nothing. It is on the main window's menu bar after Tools (File, Options, Tools, Scene, Web, Help). Without
a Tools menu it follows Options. Other windows' menu bars do not have it, and Oddballz has no Scene menu: the bar
shows it only where the game gives it rows.

| Row | Command | Rooms that have it |
| --- | --- | --- |
| Mouse Holes Closed | 61220 | Every playable room except in dogs-only mode. |
| Disable Ants | 61221 | The Back Yard. |
| Disable Cockroaches | 61222 | Every playable room. |
| Disable Leaking Faucet | 61223 | The Kitchen in both room sets. |
| Disable Refrigerator Hum | 61231 | The Kitchen in both room sets. |
| Disable Mosquito | 61224 | South Seas in both room sets. |
| Disable Ship | 61225 | South Seas in both room sets. |
| Disable Waves | 61226 | Beach and South Seas in both room sets. |
| Disable Outdoor Noises | 61232 | Outdoor rooms, rooms whose openable windows play outdoor sounds (Family Room, Nursery and the Petz 4 Kitchen), and custom scenes with ambient background sounds. |
| Weather Effects | 61227 | Rooms with rain, snow or sandstorms, including window effects. |
| Day-Night Effects | 61228 | Rooms with native lighting or a loaded alternate lighting picture. |
| Room Items... | 61229 | Every room, including rooms with no items of their own. |

The first nine rows are switches. A tick shows which ones are on.
Mouse Holes Closed, Disable Cockroaches, Disable Waves and Disable Outdoor Noises are saved per room.
Classic and extended views of that room share the same choice. The other switches retain their existing shared settings.

The game decides which rows a room has. Once in every world update it asks the current room
(`native-scene-options.js`, called from `native-world-update.js`) and tells the menu bar when the list changes, so
the menu follows the game from room to room. Custom scenes use their individual scene names. Opening the menu checks the current
room's lighting and weather support because pictures may finish loading after entry. A menu that is open when the room changes keeps its
rows until it closes, and a click on a row the new room does not have changes nothing.

The menu is made in `web/shared/browser-application-menu-platform.js` (`BROWSER_SCENE_MENU`,
`BROWSER_SCENE_ROWS`).

## Mouse Holes Closed

The original game's General Options box used the global Shell byte `+3ef`, stored as "Cover Mouse Hole".
The port uses that legacy value only as a default for rooms with original mouse support. Changing the Scene row
updates the current room's saved choice and leaves every other room unchanged. The General Options dialog still
hides control `0x3fb` ([General Options](options-windows.md#the-port-of-the-dialog)).

Rooms whose original Area answers `+e8` with true start with mouse holes open unless the legacy global choice
closed them. Other rooms start closed. A dogs-only installation has no Mouse Holes Closed row, retaining the
original species restriction. Cockroaches remain independently available in dogs-only mode.

Opening a room without authored entrances creates three invisible native Lairs beyond its left and right edges.
They follow the room bounds when it resizes and keep the existing native movement and food-selection logic.
The Area owns these actors and their storage. Original entrances and their artwork remain intact.

The game keeps updating while the menu is open:

- Closing the room's holes sends roaming mice home and prevents new activity. A mouse held or touched by a pet
  finishes that interaction first.
- Authored mouse holes switch between their original covered and open filmstrip frames.
- Luring a mouse checks the same room-specific choice.

## Disable Ants

Ants are a port addition of the Back Yard ([Ants](../world/back-yard-and-asian-temple.md#ants-port-addition)).
While the switch is on, no group of ants comes. Ants that are out when it is turned on put down the food they hold
and run out of the room, as they do when a bottle's mist touches one. Turned off again, ants come as they come to a
room the game has just entered: after 101 updates with food on the floor.

## Disable Cockroaches

Cockroaches start enabled only in the Kitchen. Other rooms can enable them through this row.
Their original food, elapsed-day and game-tick gates remain in effect
([when they come](../original-game/quirks.md#cockroaches-never-leave-their-holes-outside-the-kitchen)). While the switch is on:

- A Cockroach does not come out. Its activity test (Mouse `+4a0`, `52de50`) refuses it as it does in a room
  without cockroaches (`native-mouse-activity.js`).
- A Cockroach that is out turns back home and does not set out again. The two Mouse states that read Mouse Holes
  Closed read this switch the same way for a Cockroach (`native-mouse-state-activation.js`).

Mice are not affected by this switch, and Cockroaches are not affected by Mouse Holes Closed, as in the original.

## Disable Leaking Faucet

This setting starts unchecked, allowing the Kitchen's idle water drips and their
sounds. Checking it disables the idle leak. Unchecking it allows the leak to
resume. The choice applies in both room sets and is retained across room travel
and game restarts.
Opening either tap manually still pours water and plays the running-water sound.

## Disable Refrigerator Hum

This setting starts unchecked, allowing the Kitchen's periodic refrigerator
compressor start, looping hum and stop sounds in both room sets. Checking it
stops any active compressor hum loop immediately and prevents new compressor
cycles from starting while checked. Unchecking it lets the compressor schedule
resume. Opening and closing the refrigerator door and its door sounds remain
unchanged.

## Disable Mosquito

The Mosquito is one of the themed toys South Seas can make when the game enters it
([the room's entry](../world/beach-and-south-seas.md)). No other room makes one, so only South Seas has the row. While
the switch is on:

- An entry whose draw is the Mosquito makes no themed toy for that visit. The draw itself is made as before, so the
  other toys keep their chances. The port chose this over drawing again, which would change the room's random
  sequence.
- The room's Mosquito that is out when the switch is turned on is taken away at the room's next update, as it goes
  when the game leaves the room. One that a pet or the hand holds goes once it is let go.

The same rule applies to a Mosquito brought in through **Scene > Room Items...**.

## Disable Ship

South Seas asks its pirate ship to start on every update, and the ship sails in from the left edge whenever it is
not already in the room ([the ship](../world/beach-and-south-seas.md#native-room-behavior)). The restored room of the
Petz 4 set uses the same ship ([restored room pirate ship](../world/beach-and-south-seas.md#restored-room-pirate-ship)).
While the switch is on:

- The ship's Start does nothing, so no voyage begins. The room's random draws and the Petz 5 room's ocean sound
  stay as they are.
- A ship that is out when the switch is turned on goes to the Crib at its next update, as it does at the end of a
  voyage.

Turned off again, the room's next update starts a fresh voyage from the left edge.

## Weather and lighting

Choose **Global Weather Effects** and **Global Day-Night Effects** in General Options.
New rooms follow those choices. To change only the current room, open **Scene** and
choose a setting from a side menu. A tick marks the selected choice. Choose
**Use Global** to follow the current and future settings in General Options again.

- **Weather Effects** has two groups. The first sets whether weather runs in this
  room with **Use Global**, **Enabled** or **Disabled**. The second sets the weather
  type. Choose **Natural Weather** for the normal schedule or **Clear** to prevent
  storms. **Rain**, **Snow** and **Sandstorm** appear only in rooms that support them.
  Disabling effects stops new precipitation and sandstorms but remembers the type.
  You can still choose **Natural Weather** to clear a saved override.
- **Day-Night Effects** offers **Use Global**, **Compressed Time**, **Real Time**,
  **Always Night** and **Off (Always Day)**.

Existing weather and lighting choices carry over from Cheat Options. They stay
with the room when you travel or reopen the game.

## Disable Waves

Beach and South Seas retain separate choices. Disabling Beach waves prevents new waves and retires an active
wave without deleting a toy it was carrying. Disabling the restored South Seas wave makes the foreground dry,
removes its water-contact region and cancels its schedule. Re-enabling it waits a fresh initial delay.
The wave's audio plays once when it starts and respects the Area Sounds setting.

## Disable Outdoor Noises

Rooms that play periodic outdoor background audio offer a separate per-room choice:

- Outdoor scenes (Adoption Center, Back Yard, Beach, South Seas, Arabia, Asian Temple, Circus, Wild West and Snow).
- Indoor rooms whose openable windows let in outdoor sounds when open (Family Room, Nursery and the Petz 4 Kitchen).
- Custom Playscene Editor scenes that include periodic ambient background sound groups.

Indoor rooms without outdoor ambience (Playpen, the Petz 5 Kitchen, Salon, Fantasy Castle, Haunted Mansion, the
restored closets and custom scenes without ambient sound groups) omit the row. Checking it stops any currently
playing tracked outdoor clip for that room and silences further periodic outdoor noises while preserving the room's
random draw sequence, visual prop animations (drifting clouds, planes, rustling leaves, window blinds, pirate ship,
flying geese and butterflies) and interactive window, tap and toy sounds. Beach and restored South Seas wave splash
sounds stay controlled by **Disable Waves**.

## Room Items

Open **Scene > Room Items...** to see the current room and its [available items](menus.md#native-page-menus-go-to-and-options).
Choose an **Item** and press **Bring**. Some items arrive with a visiting host. If the room has no
items of its own or cannot bring the chosen item, the window explains why beside **Bring**.

Use **Refresh** to check availability again, **Close** to return to play or **Help** for details.
Bringing an item takes effect immediately.

## Where the settings are kept

| Setting | Kept in | Carried by Back Up | Reset rooms and settings |
| --- | --- | --- | --- |
| Mouse Holes Closed | `petz-port.scene-options`, by room. | Yes. | Original room defaults. |
| Disable Ants | The browser's `petz-port.disable-ants`. | Yes. | Back to off. |
| Disable Cockroaches | `petz-port.scene-options`, by room. | Yes. | Original room defaults. |
| Disable Waves | `petz-port.scene-options`, by room. | Yes. | Back to off. |
| Disable Outdoor Noises | `petz-port.scene-options`, by room. | Yes. | Back to off. |
| Weather Effects | `petz-port.scene-options`, by room. | Yes. | Use Global. |
| Day-Night Effects | `petz-port.room-lighting`, by room. | Yes. | Use Global. |
| Disable Leaking Faucet | The browser's `petz-port.leaking-faucet`, with the inverse checkbox value. | Yes. | Unchecked, allowing leaks. |
| Disable Refrigerator Hum | The browser's `petz-port.disable-refrigerator-hum`. | Yes. | Back to off. |
| Disable Mosquito | The browser's `petz-port.disable-mosquito`. | Yes. | Back to off. |
| Disable Ship | The browser's `petz-port.disable-ship`. | Yes. | Back to off. |

The shared browser settings are entries of the port's gameplay toggles (`BROWSER_GAMEPLAY_TOGGLES` in
`web/petz/browser-general-options-extension.js`, marked `menu: 'scene'`). They are stored, handed to the game's
worker and read by the game like the toggles of General Options' Gameplay group, without a row in that group. The
game reads them live (`world.nativeGameplay.disableAnts`,
`world.nativeGameplay.leakingFaucet`, `world.nativeGameplay.disableRefrigeratorHum`,
`world.nativeGameplay.disableMosquito` and
`world.nativeGameplay.disableShip`), so a click
applies at once. The legacy `petz-port.disable-cockroaches` value seeds original-room defaults
but is no longer changed by the Scene row. Per-room choices use the versioned `petz-port.scene-options` record,
which is included by the ordinary browser-settings backup and cleared by room reset.

The stored `leakingFaucet` value and `petz-port.leaking-faucet` retain their
positive meaning: `true` allows leaks and `false` disables them. Only the menu
checkbox is inverted, preserving existing saved choices. The default remains
`true`, shown as unchecked.

## Deployment keys

| Key | Restricts |
| --- | --- |
| `menu.scene` | The Scene menu. |
| `menu.scene.mouse_holes_closed`, `command.61220` | Mouse Holes Closed. |
| `menu.scene.disable_ants`, `command.61221` | Disable Ants. |
| `menu.scene.disable_cockroaches`, `command.61222` | Disable Cockroaches. |
| `menu.scene.leaking_faucet`, `command.61223` | Disable Leaking Faucet. |
| `menu.scene.disable_refrigerator_hum`, `command.61231` | Disable Refrigerator Hum. |
| `menu.scene.disable_mosquito`, `command.61224` | Disable Mosquito. |
| `menu.scene.disable_ship`, `command.61225` | Disable Ship. |
| `menu.scene.disable_waves`, `command.61226` | Disable Waves. |
| `menu.scene.disable_outdoor_noises`, `command.61232` | Disable Outdoor Noises. |
| `menu.scene.weather_effects`, `command.61227` | Weather Effects. |
| `menu.scene.day_night_effects`, `command.61228` | Day-Night Effects. |
| `menu.scene.room_items`, `command.61229` | Room Items... also respects `menu.options.cheat_options.room_item`, `menu.options.cheat_options` and `command.61202`. |

A hidden row is left out of the menu, and a room whose only rows are hidden greys the menu out. A disabled row
cannot be clicked. Disabled switches still show their tick when on. The General Options keys do not restrict the Mouse Holes Closed row. For
other menu keys, see [Deployment settings](../../setup/deployment-menus-and-routes.md#native-game-menus).

## Limits

- The menu has not been seen in a browser yet: the tick, the greyed-out look and the placement on a phone are read
  in code and covered by component tests only.
- Hiding a row does not turn its setting off. A deployment that hides Disable Ants leaves a player's stored choice
  as it is.
