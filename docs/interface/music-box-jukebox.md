# The Music Box Jukebox

[Documentation](../README.md) | [Interface](README.md)

The port's Jukebox panel for the Music Box: its controls, track selection and limits.

## Music Box Jukebox

Open the Music Box and press its change-music button to open its song window:
media player controls in a classic window like Sound Options. The window is
titled **Music Box**. The title is `jukebox.title` in `web/content/ui-en.json`,
the only place a player sees the window's name; the code, the catalogue keys,
the tests and these pages call the window the Jukebox. Its Tracks list box
shows the available Songz files as eight whole rows with the selected track in
the highlight colour and a classic scroll bar; once the keyboard is used, a
dotted focus rectangle marks the selected row. Choosing a track by click, tap
or keyboard (arrow keys, Home, End, Page Up, Page Down or a typed first letter)
plays it at once; quick key presses play only the last choice. Double-clicking
a stopped or paused track plays it. Tracks of an enabled mod
([Options > Mods](../petz/interface/mods.md#options--mods)) are listed with the others, by the name the
pack gives them.

Below the list, icon buttons work like a music player: Previous, one Play/Pause
button, Next and Repeat. Each has a tooltip and an accessible name, and a
dotted rectangle shows keyboard focus. Play/Pause shows Pause while a song plays
and Play otherwise, following the game too (for example when the box ends a
song itself). Pause keeps the playback position; Play resumes there, or starts
the selected track. There is no Stop button, and no Close button: the title-bar X and Escape close the
window. The status line at the bottom shows
Playing, Paused or Stopped from the native state. Playing means the box is
playing its song; with Sound Options' Mute on or the Music volume at zero the
song still runs, unheard. A box that plays with no song at all reads "Playing
(game sounds are off)" (see Game sounds off below).

**Playing from the panel.** Pressing Play, Previous or Next, or choosing a
track, makes the panel drive the box as a playlist: each track plays once and
the next one in list order follows, without the box's own play-time limit.
Choosing a track while one plays switches to it and continues from there.
Repeat (port setting) cycles through three modes; its icon and name show which:

- Repeat all (default; icon lit): after the last track the list starts again
  from the first. Next on the last track goes to the first, Previous on the
  first to the last.
- Repeat one (icon lit with a small 1): the current track repeats until paused.
  Next and Previous move to the neighbouring track, wrapping, and repeat that.
- Repeat off (icon unlit): the list plays to its end, then the box stops with
  its lid open and Play/Pause returns to Play. Next on the last track ends the
  list the same way; Previous on the first track restarts it.

Previous and Next work while paused too, playing the new track. What belongs
to a press on the box comes only when playback starts from stopped or paused,
as the original button press: the lid and button sounds, the button animation,
a new play time and event 13. While a song plays, pets still get event 13
every 60 updates.

**When pets are told that a song starts (event 17).** In the original every
song start is a press on the box or its lid, and each one plays the song,
classifies it with `+2f0` and pushes event 17 (`10001c33`, `10001d92`,
`10001f1b`). A pet that handles the event asks the box whether a love song is
playing (`+268`, in `4ffea0`), and reacts to it only then; nothing else asks,
so pets learn the love class of a song from that event alone. The panel keeps
to that without sending pets an event per track:

- a song the player starts tells them: a pick, Previous, Next, and Play from
  stopped or paused;
- the list moving on by itself tells them only when the love class changes: a
  love song begins after an ordinary one, or an ordinary one after the love
  songs. Between two ordinary songs, or two love songs, nothing is sent;
- Repeat one starting the same track again tells them nothing.

The panel stops driving the box when the player pauses, when the
list ends with Repeat off, and when the lid closes (a pet's use or the room's
mouse) or the box is picked up or put away; native code silences the box as
before.

**Game sounds off.** The original's Play Sound Effects option ("Petz 5 Sounds
On" in its General Options) silences the Music Box too: the box's update stops
its song while the option is off (`10001d0e`..`10001d2c`) and plays the
current song again, with event 17, when it is back on (`10001d51`..`10001dbf`).
The port shows no control for that option, but a stored value still applies.
With it off the box plays as the original does, lid open and turning with no
song, and pets still get its events. There is then no song whose end the
panel could follow, so the list waits on its track, the status reads "Playing
(game sounds are off)" and Play/Pause still offers Pause. When the option is on
again the track plays from its start and the list moves on from there. Sound
Options' Mute and volume sliders are page output only: a muted song runs to
its end and the list advances.

**Playing from the lid.** A song started by opening the lid in the room, or by
a pet, plays as in the original: its track repeats until the box's own play
time of 675 to 899 game updates (about 34 to 45 seconds) ends, then the box
stops with its lid open. Opening the panel shows such a song as playing but
does not change it; only Play, Previous, Next or a track choice hand it to the
panel. A player who never uses the panel sees no change to the toy.

The Repeat mode applies to every Music Box. It is kept per browser under
`petz-port.jukebox-loop` (`all`, `one` or `off`; a stored `true` or `false` from
the earlier two-state Loop reads as Repeat all or off), which player backups
include and Options > Debug Options > Reset removes (back to Repeat all).

Keyboard focus stays in the window, and a press beside it keeps focus there,
so Escape and Tab keep working. Closing the window or pressing Escape leaves
playback running, including a playlist. The window closes by itself when the
box shuts, and when the box is put away or picked up. Putting the box back into
the Case closes its window, as putting Oddballz's Pop Box back into the Shelf
closes that box's window; a component test (`tests/petz/native-music-box.test.mjs`)
puts a playing box into the Case and checks that its control then answers "not
available". In the game's terms "in the Case" is the box added to a sprite
host: `ToySprite::AddInHostExtraCode`, the box's `+1fc` (`23b0`), which shuts the lid and stops the song; the port's `added`
retires the window's control there whenever the box is added to any host. The
routes into the Case (the hand's drop on it, Cleanup, a room change that stores
the toy) were not traced one by one; they are covered as far as each adds the
box to a host, which is how a sprite changes host. The control also answers
"not available" while the box is grabbed (`+21c` GetGrabbing is not null), its
lid is shut, or its host is not the one the window was opened in; the window
closes at its next reading, within a quarter of a second. Unlike Oddballz's Pop
Box panel, which stays open while the box is carried, Petz 5's window closes on
the pickup. With two Music Boxes in a room, the window controls the box whose
button opened it, and each box plays and stops its own song, also when both
are on the same track
([bug fix](../petz/world/bugs/original/music-box-keeps-playing-when-shut.md)).
The Repeat mode is the one setting they share: a mode chosen in one box's
window also applies to a song the window started on the other box, at that
box's next update. A track that has already
ended when Repeat one is chosen starts again.

Music volume applies live by drag, arrow keys or the mouse wheel (one step a
notch, as in Sound Options) and uses the same saved music-channel setting as
Sound Options. It also affects other sounds routed to that channel.
The bar is Sound Options' own level row (`soundLevelRow` in
`web/shared/browser-trackbar-wheel.js`, used by both windows), and with both
windows open each follows the other at once, Sound Options' Cancel included
(Cancel puts the Music volume back only when it was changed in Sound Options):
the page's levels (`createBrowserSoundLevels` in
`web/shared/browser-sound-output.js`) tell every open bar of each write.

On desktop the window stays within the visible game viewport. Below 1056
pixels wide it uses the whole screen with 16-pixel text, 56-by-44-pixel icon
buttons on one row, a 44-pixel close box and 40-pixel track rows, showing up to
eight and at least three whole rows; it refits when the screen turns.

Both runtimes have [verified native playback controls](../petz/testing/music-box-and-mods.md#music-box-track-selection)
and [verified panel layout, playlist, Repeat and phone sizes](../petz/testing/music-box-and-mods.md#music-box-jukebox-panel).
Physical speaker output and real touch devices were not tested.

**Shared with Oddballz.** The window and its session facade are
`web/shared/browser-music-box-jukebox.js` and
`web/shared/browser-music-box-controller.js`; the two files of those names in
`web/petz` export them unchanged, so Petz 5's imports, behaviour and tests are
as before. The shared window takes four things from a game, all optional and
unused by Petz 5 except the first's default: `titleKey` (the window's name),
`extras` (a part of the window the game fills, between the volume and the
error line), `rows` (called at every showing of a state with the list box, so
a game can add to each track's row; a press on what it adds is not a choice
of the row) and `isOpen`. Oddballz's Pop Box opens the same window, titled Pop
Box, from a click on the box, with Song Length and Add Song... in that part
and a tick box in each row. Petz 5 passes no `rows`: its list,
its behaviour and its tests are unchanged.
What a command does to a toy stays with each game
(`web/petz/native-music-box.js`; for the Pop Box see
[The Pop Box's panel](../oddballz/camera-and-pop-box.md#the-pop-boxs-panel-petz-5s-music-box-controls)).

## Bugs

- [A Music Box keeps playing after its lid is shut or it is put away](../petz/world/bugs/original/music-box-keeps-playing-when-shut.md) (original game): A Music Box can replay another box's cached song and never stop it.
- [A Repeat mode change reached only one of two Music Boxes](bugs/port/repeat-mode-reached-only-one-music-box.md) (port): Only the box whose window was open followed a Repeat change.
