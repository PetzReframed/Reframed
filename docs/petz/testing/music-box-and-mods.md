# Music Box and Mods checks

[Documentation](../../README.md) | [Testing](README.md)

What is verified about the Music Box and the Enchanted Box (input, the Mouse closing a box, dancing, the Jukebox
panel, two boxes at once), about storage of music packs, and about the Mods installer, window and adapters. The
features are described in [the Music Box in the port](../world/toys-in-the-port.md),
[Music Box Jukebox](../../interface/music-box-jukebox.md) and [Mods](../interface/mods.md).

Browser checks run the published page in headless Edge with their own storage and real input, end with the game's
Close and need a new folder for `--out`. Sound is always judged from the game's and the page's playback state; no
check listens to a speaker.

## Music Box player observation

`tests/petz/native-music-box-original.test.mjs` clicks a shut, settled lid (or the button of an open box with no
song) until a song plays, and does not assume that one click opens the box: the cat can walk over the dropped box
within its first 40 updates, locomotion's toy bump (`+274` SetUsed) opens the lid and starts a song, and a second
bump queues the shut, so a single player click would close the box. That is original behaviour.

## Music Box short and double-click input

The Music Box accepts fresh ordinary and left-double button presses. The
browser input buffer retains short button transitions until native input
sampling observes them and cancels recorded or already-posted transitions
through ordered `WM_CANCELMODE`. Existing ownership and open-button gates
remain in force. The composed checks use the actual Shell projection and
native input prelude, including double-history byte `+2ef`.

`tests/petz/native-music-box.test.mjs` and the input, application and Shell suites include a double-edge regression
of the Music Box; the source test distinguishes the original Music Box's ignored double-click from the browser's
input buffering.

In the browser, on both runtimes, at each of the presentation rates 20, 40 and 60: ten short taps, two held
presses and two pairs of detail-1 and detail-2 presses. All 96 presses advance the song exactly once. After the
final double-click, 20 observations keep an open lid and the same song, and a real drag moves and releases the
box. Short taps lasted between 11 and 98 ms including scheduling, so not every tap was below 50 ms. These are
input checks, not measurements of frame rate. A lid that closed once without a press during this work is
explained under [the Mouse bump check](#music-box-closed-by-the-mouse).

## Music Box closed by the Mouse

A lid closed once in a browser run with no press in the gap, and earlier runs had shown the box moving
unrequested. The adopted roster was empty, which had hidden that the room still has a live Mouse.

A diagnostic run on the main runtime tested the Mouse directly. It writes no native state: it carries the open
box to the Mouse with drag input, then parks the pointer away from both. On the first carry the box's `+274` is
called from `native-mouse-object-collision.js` (`BumpAnyToys`, from the Mouse's active state) with the Mouse
(table `0x5b7124`) as argument, the song changes, and the next update selects `ShutA` with no input edges. The
closure leaves the box's left edge unchanged, so a shift of the box comes from a push and not from closing.

The body matches the original (`52e200` and Music Box `10002300`), so this is original behaviour and the port is
unchanged ([quirk](../original-game/quirks.md)). The original run that closed had no trace, so its cause is
inferred: the port's lid toggle has two writers, this `+274` and a click on the lid, and every press in that run
was on the button, 28 pixels below the lid. One detail counts against the inference: `+274` draws a new random
song, and that run's song stayed the same, which needs the draw to land on the same song, a 1-in-19 chance. A
traced replay of the same presses without a Mouse contact showed no closure and no `+274`.

Checks that need a box to stay open therefore turn on Mouse Holes Closed first. They do it in the Family Room
through [the Scene menu](../interface/scene-menu.md), which has the row in a room with mouse holes. The runs
recorded on this page ticked the box in General Options, where it was then. The checks have not been run since
they use the menu.

## Music Box

The dancing plan's phase-13 visibility check reads the canonical Shell
rectangle's named edges. It keeps an on-screen pet dancing while both overlap
dimensions are at least 30 pixels; less overlap sends the plan back toward the
box. The previous port used absent `field0/4/8/c` properties and incorrectly
took that return branch even for a fully visible pet. Regressions use actual
Shell storage at zero, negative and shifted origins and cover 29/30-pixel
boundaries on every edge, no overlap and song completion. Original
`1000399d..10003a34` establishes the rectangle reads, thresholds and phase-8
branch. This is component evidence, not a browser observation of dancing.

`tests/petz/test_native_music_box.py` (13 tests, needs `PETZ_GAME_DIR`) checks the
module and the executable:
- it pins the SHA-256 of 24 Music Box bodies: the constructor, destructors,
  `+2e4`, Host RunClicks and RunUpdate, every own root slot, the goal Execute,
  the plan and its three helpers, the state and `GetSprite`;
- `GetSprite`'s `0x3cf4`, the constructor's table, virtual-base, head and flag
  stores, ToySprite `4eb7d0` and `PetzNew`;
- that against the Blue Dog Brush only `+74`, `+198`, `+19c`, `+1ac`, `+1b0`,
  `+1ec`, `+1fc`, `+268`, `+274` and `+2e4` are the module's own and `+2a8` is
  `PlayFoleySound`, plus the `+2ec`/`+2f0` class slots and the two Host
  bodies;
- the `+2e4` rows (adjective 2 = 17), the `PushA`, `*.wav`, Songz and sound
  paths, the FindFiles imports and the three registrations; that
  `FILE_INVENTORY` lists every Songz WAV in name order;
- RunClicks' and RunUpdate's `r%225+675` countdown, the 60-update event 13,
  event 17, `48c680`/`48c040`/`4cefd0`/`48c930`, the user-stop global and the
  nine animation group names; the four `love` letters in `+2f0`;
- that the filter, IsWilling and Respond are the Enchanted Box's instructions,
  the descriptor tables, and Respond's own reference tables `68e8`/`68fc`;
- that the Enchanted Box's Execute, plan, helpers and state are the same
  instructions 0xd0 lower, with the same phase map;
- that `+1ec` is the Catz Plush's `PatchDownloadedScripts` with only the
  four field offsets changed;
- the Execute's 30% roll and adjective 17, both script paths, the plan's five
  action bases, `0x59`/`0x1d`, its phase map and jump targets, the cat/dog
  push slots and `NewState`, and the state's cues and imports;
- that the inventory row is the module's resource directory, byte for byte.

`tests/petz/native-music-box.test.mjs` covers
[`native-music-box.js`](../../../web/petz/native-music-box.js)
and [`native-music-box-behavior.js`](../../../web/petz/native-music-box-behavior.js)
on a box built by the real Family Room toy factory:
- the kind, tables, size and constructor flags;
- `+2f0`/`+268` love songs, `+274`;
- RunUpdate opening with a looping song and event 17, the countdown
  starting in the same update, event 13 at multiples of 60, `SpinA`, the end
  of a song, sound turned off and back on, and a shut while spinning;
- RunClicks' lid and button rectangles, the shut-box case and the user-stop
  reference;
- the `PushA` drawing and its wrap (and the division fault);
- plan phase 12's action choice in five trait/biorhythm cases, plan phase 13
  (stay, off screen, music over), and the Enchanted Box's copies running the
  same plan.

The Case inventory observation (`tests/petz/native-case-inventory-original.test.mjs`)
presses the Music Box row: a real box comes out on the cursor and stays
where it is dropped.

`tests/petz/native-music-box-original.test.mjs` is the real-input observation
(about six minutes, on the imported assets with a male cat built by the fixture).
It mounts the Songz WAVs as production does and routes the Family Room
toy platform ahead of the Case catalog's, as production's platform order
does. It records the files `XSoundPlay` opens and the DirectSound `Play`
calls only to observe them. It asserts:
- the Case row press, the 19-song list, the registered goal;
- the lid opening, the song file opened and played in a looping buffer, and
  a countdown in `675..899`;
- after prior acquaintance (Personality learn), that the cat chooses the
  Music Box goal, its `+1ec` patches the cat and the plan reaches the Music
  Box state;
- a compatible native save and reload.
`timeGetTime` follows the simulated clock: with a constant clock the patch's
180-tick wait would refuse every pet.

- `python -m tests.petz.check_browser_native_music_box_dog --runtime worker|main` (`--updates`, default 12,000): the
  test male dog built for the run (`tests/petz/built_pets.py`) dances to a Music Box played with real input in the
  Family Room; the check records frames and pixel changes while the dog is in the Music Box state. Passed on both
  runtimes with a saved dog's file, before the check built its pet. In the original, dogs never dance, because the
  box's dog dance frames have a version the game refuses; see [the Music Box in the port](../world/toys-in-the-port.md).

`tests/petz/native-music-box-viewport-original.test.mjs` is a shorter observation of the viewport rule on original
resources. It keeps the learned-acquaintance precondition and a component clock of 100 ms per update. Case
pickup and drop and lid and button input lead to the original goal selection and dancing; no action, state,
geometry or random result is forced. The observer requires a completed phase 13 for the acquired box, matching
plan and state, at least 30 pixels of overlap on both axes and changing dance frames; it allows 1,200 updates to
qualify and then follows 40 more. The cat case is the built male cat, taught first through the game's own
learning (`Personality::ReinforceAssociation`, `0x530560`): the Music Box goal with the box as its object is
rewarded 25 times, as a player praises a cat that played to the box; untaught, a newly adopted cat did not dance
within 3,000 updates. The dog case is a male Scottie built by the fixture. Both passed when the cat case read a
saved male cat: the cat qualified at update 135 with a minimum overlap of 106 pixels, the dog at update 675 with 63;
the taught cat has not been run yet. `tests/petz/native-music-box-viewport-observer.test.mjs` rejects
attribution to the wrong box, an incomplete or faulted completion, and metadata errors or overflow. This is
component integration; it claims neither a browser result nor acquaintance acquired naturally.

```powershell
$env:PETZ_GAME_DIR='<Petz 5 installation>'
node --test --test-name-pattern='reacts to a Music Box' tests/petz/native-music-box-viewport-original.test.mjs
node --test tests/petz/native-music-box-viewport-observer.test.mjs
```

## Music Box track selection

The Music Box's existing change-music button opens the Jukebox with the actual
Songz track list, media-player icon buttons (Previous, Play/Pause, Next,
Repeat) and Music volume. Selecting a track follows the native playback/event path.
Pause retains the same sound handle, position and countdown. Closing the panel
does not stop playback. Music volume uses the existing saved music channel
shared with Sound Options.

The engine keeps its `stop` control for the end of the list with Repeat off; it
differs from `pause` in rewinding the sound (Stop and position 0) and dropping
the saved handle, so the next Play starts afresh through the native selection
path (new play time, lid sound and events) instead of resuming. Closing the
panel never stops a song, and a box that is put away or picked up is silenced
by its own native Added path.

The tests in `native-music-box.test.mjs` and the four
`browser-music-box-*` suites cover original lid/pet-use behavior, exact sound
handle and allocation validation, native membership retirement, both global
pause orderings, muted logical playback, native-task serialization, worker
forwarding and the playlist. A song started from the lid keeps its looping
sound, its play-time countdown and its end with no buffer calls, also after the
panel sends a Repeat mode. A track choice while playing plays the new song once
with event 17 of the song start and nothing of a press: no Foley sound, no
event 13, no random draws and an unchanged play time; an ended track (seen on
two updates) is followed by the next with no event 17 between two ordinary
songs or two love songs, and with one when a love song begins or the love
songs end (the track is classified by `+2f0` first); a pick, Next and Previous
send it; Repeat one starting an ended love song again sends nothing; with Play Sound
Effects off the box plays with no song, the snapshot says it is not audible,
an ended buffer does not move the list and the play time is still topped up,
and with the option back on the track plays once more with event 17 and the
list advances again; Repeat all wraps after the last track; the play time is topped up while
the panel drives; Repeat one loops the track past 30 play-time ends; Repeat
off advances and stops after the last track with the lid open; Next on the last
track ends the list and Previous on the first restarts it with Repeat off;
Pause ends driving and Play resumes the same buffer to play once; Play from
stopped is the original press (Foley, events 17 and 13, two draws). The
panel tests in `browser-music-box-jukebox.test.mjs` cover the status of a box
that plays without its song ("Playing (game sounds are off)", Pause still
offered, plain Playing for a snapshot without the field), literal filenames,
translated labels, delayed polling, stale responses, coalesced live volume
across close/reopen, the wheel on the volume trackbar, overlay bounds on
desktop and phone widths, list rows and keys, the icon buttons and their names,
the Play/Pause toggle following the game, the Repeat cycle with its name, look
and storage, migration of a stored `true`/`false`, the Repeat sync not being
replaced by a track choice, coalesced track choices and double-click.

```powershell
python -m tests.petz.check_browser_native_music_box_tracks --runtime worker|main --out <new folder>
```

The check takes the Music Box from the Case with real mouse input, places it in the Family Room, opens the lid
and presses its button. It verifies all 19 original file-name labels, an explicit native track selection, Pause
holding the exact sound position and countdown, Play advancing the same handle, Previous and Next reaching their
native indices, live readback of the music volume, and Escape leaving playback running. It also scrolls to each
control at 280×640 and 640×240 and checks its position on screen. Both runtimes pass.

The tests inspect native and WebAudio playback state, not speaker output or an audible comparison of every
track. Dancing is covered separately above.

## Music Box Jukebox panel

```powershell
python -m tests.petz.check_browser_jukebox_layout --runtime worker|main --out <new folder>
```

The check places the Music Box with real mouse input as above and asserts on
the panel the browser laid out. In the Family Room it first turns on Scene >
Mouse Holes Closed (the original's own option, Shell `+3ef`), so
the room's Mouse stays in: a Mouse that runs into the box uses it one time in
four (`52e200`), which shuts the lid and picks a random song. The profile has
no pets and the Family Room no host characters, so nothing but the check can
then shut the box, and each time the check opens the panel it first asserts
that the lid is still open. Headless Edge runs without its default
`--hide-scrollbars`, so the classic 16-pixel list scroll bar is measured. On
desktop: the Tracks label ends above the list's sunken frame; the list shows
exactly eight 13-pixel rows with no outline, the selected row in the classic
highlight (`#0a246a`, white text) and inside the visible rows, also after End,
on reopening with the last track selected, and after Home; nothing overflows
the window and its body does not scroll. A click, ArrowDown, End and Home each
select the expected native track while focus stays in the list, and Escape
still closes the panel.

The media row is exactly Previous, Play/Pause, Next and Repeat, each an SVG
icon without text, with an accessible name equal to its tooltip; no Stop button
exists. Repeat shows "Repeat: all" by default and the engine reports it.
Play/Pause shows Pause while playing; Space on it pauses, it shows Play and
keeps focus; Play resumes and the panel then drives the box. With the box's
play time cut to five updates, panel playback is still playing 1.5 seconds
later with the play time topped up. With Repeat all, the 6.2-second last track
(TYhbox_tune) is followed by the first track while no sound of the box other
than its song plays (polled every 50 milliseconds through the advance and half
a second after it), and of the events the box pushes to the pets only one
event 17 is seen in that step, for the pick: the list moving on between two
ordinary songs sends none. The 5.8-second LovePiano is then picked and the
list moves on to LoveStrings by itself: one event 17, for the pick, and none
for the love song after it. Leopardy, the 16-second song before the love
songs, is picked and the list reaches LoveAccordian by itself: two events 17,
the pick and the love song the list reached. Nothing else is pushed in these
steps but the play time's event 13. With the game's Play Sound Effects option then switched off, a pick
of LovePiano leaves the box playing with its sound flag clear, the status reads
"Playing (game sounds are off)" with Pause offered, and eight seconds later the
track and the status are unchanged; with the option on again the status is
Playing, and with Sound Options' Mute on and the effects volume at zero the
list still moves on to LoveStrings. Repeat cycles to "Repeat: one" (stored `one`, engine `one`):
the 5.8-second LovePiano, with the play time again cut to five updates, is
still the playing track nine seconds later. Repeat cycles to "Repeat: off"
(stored `off`): the last track plays and the box stops with its lid open about
six seconds later, the toggle on Play. One wheel notch over the volume
trackbar moves the saved music volume by one step. A press beside the window
keeps focus in it. Shutting the box under the open panel (the lid-toggle
request a pet's use sets) closes it. The lid is then opened in the room: the
panel shows that song playing and not driven, and with its play time cut to
five updates it ends on the same track, the toggle returning to Play.

With touch emulation at 390×844 and 844×390, a freshly opened panel lies on
screen, shows whole 40-pixel rows (eight in portrait, three in landscape)
with no horizontal overflow, has a 44-pixel close box and push buttons, puts
the four icon buttons (at least 44 by 44 pixels) on one row inside the window,
brings every control on screen when scrolled to, and a tap on a track the list
shows selects it natively. Opening at 844×390 and turning to 390×844
refits the open panel on screen. At 390×844 the Repeat button is tapped
through all three modes with a screenshot of each. Finally the game is closed
with Repeat off, a new page starts in the same browser profile and the Music
Box is opened again: Repeat shows off and the engine reports it off; a stored
`true` then opens as Repeat all and a stored `false` as Repeat off.

Both runtimes pass, also repeatedly in a row. Before the check closed the mouse holes, the room's Mouse ended
some runs by shutting the box ([above](#music-box-closed-by-the-mouse)).

Limits: touch input is Chromium emulation, not a phone, and WebKit was not run for this panel. That the panel
drives whichever of two Music Boxes opened it and leaves the other unchanged, and that the menu bar under the
open panel takes no clicks, were seen in exploratory runs; the first is checked under
[Two Music Boxes](#two-music-boxes).

## Two Music Boxes

A Music Box always stops its own song, also on a track another box loaded
([bug fix](../world/bugs/original/music-box-keeps-playing-when-shut.md)).

```powershell
node --test tests/petz/native-music-box.test.mjs
python -m unittest tests.petz.test_native_music_box
python -m tests.petz.check_browser_music_box_two_boxes --runtime worker|main --out <new folder>
```

- **Node** (`native-music-box.test.mjs`): three boxes in one
  world over the recovered named playback (`48c680`), file playback
  (`42f3e0`), cache hit (`42f520`) and `StopMySounds` (`4315a0`); only the
  WaveFile load and the cache miss are stand-ins that fill the next cache row
  as the original does. A loads Rock and is shut; B plays Rock and is shut:
  nothing plays, and each row carries its own box's mixer as owner and
  identity. The same box replays its own row without a new one, and going
  into a sprite host (the Case, `+1fc`) silences it. Two boxes on Rock at once
  are two sounds; shutting one leaves the other; the sound option off and on
  and `+1b0` act on the box's own song; a third box (a new sprite) gets its
  own row; different songs at once. Without the fix, shutting B left Rock
  playing and two boxes had one sound. Two more tests drive two boxes
  from their Jukebox controls: Repeat all chosen through A's control stops B's
  playing song from looping and B's list moves on, Repeat one chosen through
  B's reaches A's playing song, Repeat off ends B's list after its last track;
  and a track that had ended when Repeat one arrived (through the other box,
  or through the box's own control in the moment before its list moves on)
  starts again with event 17.
- **Python** (`test_song_owner_word_and_the_shared_sound_cache`): the three
  song starts push a zeroed register as owner; `42f520` compares the owner
  argument with the row's owner word and never reads a row's mixer; `4315a0`
  compares `this` with the row's mixer.
- **Browser** (`check_browser_music_box_two_boxes.py`, an empty profile, mouse
  holes closed, real mouse input): two boxes are taken from the Case into the
  Family Room. "Silent" means no `Resource\Songz` sound in the game's sound
  cache is playing on the page.
  1. A plays Rock from the Jukebox and is shut: silent. B plays Rock from the
     Jukebox and is shut: silent. B's lid then loops Rock: one sound, from a
     row with B's mixer as owner and identity, A's row stopped. B shut: silent.
  2. B is opened again and dragged into the Case while it plays: silent at
     once and three seconds later, one box left.
  3. A new box from the Case loops Rock from its lid: its own row. Shut: silent.
  4. A loops the 18.8-second TYenchbx_jingle and the new box loops Rock, two
     sounds. The Jukebox opened on the new box shows Rock; Next, Pause, Play, a
     pick of the last track and, with Repeat all, the list moving on by itself
     after it change that box only, while A's track, state and song stay.
  5. The Jukebox opened on A shows A's track; Pause and Play there act on A only.
  6. Repeat one is chosen in A's window and A plays the 5.8-second LovePiano;
     the other box plays the 6.2-second TYhbox_tune; eight seconds later both
     still play those tracks. Repeat all is then chosen in the other box's
     window, and within 25 seconds both boxes are on another track, each with
     a song playing.
  7. Shutting A leaves the other box's song; shutting that box: silent.

  Each page ends with a native Close. Both runtimes pass.

Limits: a song from Local Files or a mod was not tried (it is a row of the same song list, played by the same
code); pets using the boxes are not part of the check; the Repeat step was not run in a browser against the code
before the fix (the Node tests show that failure); the other box paused or shut while one window is used, and the
sound option off with two boxes, are covered by the Node tests only.

## Enchanted Box jingle

An Enchanted Box always stops its own jingle, also after another box loaded it
([bug fix](../world/bugs/original/enchanted-box-keeps-playing-when-shut.md)).

```powershell
node --test tests/petz/native-enchanted-box-phases.test.mjs
python -m unittest tests.petz.test_native_enchanted_box_phases
python -m tests.petz.check_browser_enchanted_box_jingle --runtime worker|main --out <new folder>
```

- **Node**: three boxes in one world over the recovered named
  playback, file playback, cache hit (`42f520`) and `StopMySounds`
  (`4315a0`), with the WaveFile load and the cache miss as stand-ins. A opens
  and shuts; B opens and shuts: nothing plays, and each row carries its own
  box's mixer as owner and identity; the same box replays its own row; both
  open are two sounds and shutting one leaves the other; a third box gets its
  own row. Without the fix, shutting B left the jingle playing.
- **Python** (`test_jingle_owner_word_and_stop`): the loop byte, the pushed
  owner 0, the call to `48c680` and the stop through `48c930`.
- **Browser** (`check_browser_enchanted_box_jingle.py`, an empty profile, mouse
  holes closed, real mouse input). The Enchanted Box is not in a new Case, so
  the check uses Cheat Options > Toys > Unlock supported toys, then takes two
  boxes into the Family Room. "Silent" means no `TYenchbx_jingle` sound in the
  game's sound cache is playing on the page.
  1. A opened by a press: one jingle, from a row with A's mixer as owner and
     identity. Shut: silent. B the same, from its own row. Shut: silent.
  2. Both open: two jingles. A shut: B's plays on. B dragged into the Case:
     silent at once and three seconds later.
  3. A new box from the Case: its own row; shut: silent; into the Case: silent.

  Each page ends with a native Close. Both runtimes pass.

Limits: the box that another scene places itself is not part of the check, and the browser check was not run
against the code before the fix (the Node test shows that failure).

## Music pack storage component

`web/petz/browser-mod-music-storage.js` validates unpacked music-pack bytes against the pinned Mods v1 manifest
schema and stores immutable versions in an IndexedDB database of its own. The [Mods](../interface/mods.md) store
and runtime build on it; the tests of this section cover the component alone and claim no installation,
activation or playback.

- **Storage** (`tests/petz/browser-mod-music-storage.test.mjs`, `tests/petz/test_mod_music_storage_watchdog.py`):
  hashes, immutable snapshots, rollback, revision conflicts, malformed manifests, concurrent admission and PCM
  bounds; clean-up failure reporting of the check's watchdog.
  `python -m tests.petz.check_browser_mod_music_storage --out <new folder>` is the same on a real IndexedDB:
  rollback after a successful put request, exact rejection at the application quota, rejection of a stale
  revision from a second tab opened afterwards, reopen and readback, removal that keeps the other record, and a
  pending-close AbortError without the mutation callback running. It is not a test of the browser's own quota or
  of two tabs racing. See [Unit tests](#unit-tests) for a known fault of this check's list of served files.
- **Active selection** (`tests/petz/browser-mod-music-active.test.mjs`,
  `python -m tests.petz.check_browser_mod_music_active --out <new folder>`): validation against the current engine,
  aggregate checks before packs are read, atomic selection and retention metadata, and protection against
  removal. On a real IndexedDB: two pages captured revision 5 before a common release and exactly one publication
  won; an explicit abort after successful puts of previous selection, active selection, retention and metadata
  rolled everything back, confirmed on reopen; a deletion between validation and publication rejected the stale
  selection; an engine mismatch, an aggregate rejection before any record, a retained removal and missing legacy
  summaries failed without changing stored state; a returned snapshot kept its manifest and member hashes through
  deselection, failed publication and closure of the backend. The upgrade to version 2 kept version-1 records and
  metadata, closed the old writer and rejected its reopening with `VersionError`. Legacy records without
  summaries cannot be selected automatically. Retention does not track references from native saves and does not
  release old selected versions.
- **Admission limits.** Canonical PCM16, mono or stereo, 8 to 48 kHz; 64 MiB per file, 600 seconds and 128 MiB of
  decoded bytes per track (the file size limits 48 kHz stereo to about 349.5 seconds); 32 files and eight tracks,
  128 MiB of input and 256 MiB of decoded data per pack; 256 MiB for the installed store. These are admission
  limits, not guarantees of peak memory, and admission in one realm does not bound memory across tabs.
- **Archive decoding** (`tests/petz/browser-mod-archive-policy.test.mjs`): optional tighter limits on size, count
  and path collisions and a STORE-only policy, with the defaults of player backups unchanged. It returns the exact
  manifest bytes for hash verification and captures the policy values before asynchronous file reads.
- **Archive to store** (`tests/petz/browser-mod-music-archive-install.test.mjs`,
  `python -m tests.petz.check_browser_mod_music_archive_storage --out <new folder>`): the same decoder and a single
  admission gate through the IndexedDB commit. Archive and raw-manifest hashes, release identity and declared
  member bytes are checked before storage; the real-IndexedDB run includes rollback of an aborted transaction,
  quota rejection and reopen with readback. A further case consumes the output of the Mods release producer from
  an authored, committed source fixture without repacking it: the 2,824-byte archive stores its exact manifest
  and both listed members (the PCM16 track is mono, 8 kHz, 800 frames); a same-size mutation of the archive fails
  the archive hash; a valid but wrong release ID fails identity binding; both leave the existing record and
  revision unchanged; closing and reopening in a fresh document keeps the member hashes.

The fixtures are synthetic and trusted, and each check deletes its test database. Nothing here establishes
authenticity of a remote catalog, publication, native playback, uninstalling with saves that depend on a pack, or
portable backup.

## Mods installer, window and adapters

The [Mods](../interface/mods.md#implemented-in-the-game) feature is tested with synthetic packs
only: an authored 800 × 600 bitmap, generated PCM tones and a generated PNG
(`tests/petz/mod-pack-fixture.mjs`). No test fetches anything from the network or uses
a game asset as pack content.

### Unit tests

The JavaScript cases are in seven files, run with
`node --test tests/petz/browser-mod-<name>.test.mjs`:

| File | Cases | What they establish |
| --- | --- | --- |
| `browser-mod-pack` | 12 | A valid pack of a skin, a track, a preview and a notice; ownership of bytes; identity, engine, capability and override constraints; manifest size, UTF-8, grammar and duplicate members; traversal, absolute, drive, device and case-alias paths; unsupported types, executable and wrong endings, counts, categories, targets; missing, unlisted, resized and altered files; content that is not what its name says (skin, music, preview including a scriptable SVG, notice, nested archive, LFS pointer); limits that only tighten; one validation at a time; archive decoding and its refusals (wrong hash, compressed members, traversal and case aliases, a lying directory entry, truncation, encryption flag, prefixed data, size and count ceilings). |
| `browser-mod-resolver` | 7 | Exact dependency chains in mount order; replacement of the same pack's enabled version and refusal of any other version clash; missing packs and dependencies, cycles (including a self-dependency), depth and selection size; conflicts in both directions; optional dependencies; a required pack cannot be disabled first; deterministic order. |
| `browser-mod-store` | 13 | Empty store; staging without touching the enabled set; a listing that reads no pack bytes; nothing staged for an invalid pack, a missing origin or a stale revision; quota by bytes and count; rollback after successful puts (pack and enabled-set writes); the lockfile's contents; return to the previous set; conflicts, two versions and cycles refused at selection; engine mismatch; a corrupt or missing stored pack left out with its dependents while the others load; removal rules and explicit release; two connections on one revision. |
| `browser-mod-catalog` | 12 | The source rules (approved origin, own-origin path, nothing else); index and record reading with the index hash as revision; malformed index and record refused whole; byte ceilings, declared and streamed; bounded retries then the last good index marked stale; a cached index for another source or with other bytes is not used; rate limits not retried; the request time budget; a redirect outside the approved origins; a refresh rereading records; package download size, addresses and cancellation; installability reasons; SemVer order. |
| `browser-mod-service` | 20 | Settings; browse and details; a plan with every pack and the full download size before any package is fetched; install order, progress and the single publication; a package that does not match its catalog hash; a forged record caught by the file hashes; a record that disagrees with its manifest; interrupted and cancelled downloads leaving the enabled set; conflicts, cycles, missing and unavailable dependencies; unsupported, not installable, yanked, engine-bound and too-large releases never downloaded; store quota at the plan; local import off by default, staged and enabled, hostile files refused; disable and remove refusals (required, in use, enabled, mounted by a running game); updates on request, reading only installed catalog packs; an update refused while its old version is in use; yanked and changed releases reported; offline use; preview, notices and the report without local paths; concurrent calls served in turn; two services on one store. |
| `browser-mod-runtime` | 6 | Mount names and labels, shipped files untouched; a track's path from the SHA-256 of the pack version, its target and its file hash; a taken name fails that pack and replaces nothing; a failure part way removes what was added and leaves dependents out; nothing selected opens nothing, a selection mounts once and holds its versions against removal from another tab; a pack that no longer verifies is reported and the rest mount. |
| `browser-mod-boot` | 7 | No work when off or with no pack enabled; the starting note and its confirmation; an unfinished start leaving mods out, and Try Again; the settings key kept in step; saved and live references found in option records, option files and the saved checkpoint; the starting game's report reaching only its own page, with live references and release; every code having a sentence. |

The music component's own cases (`browser-mod-music-*.test.mjs`, `browser-mod-manifest-schema.test.mjs`,
`browser-mod-archive-policy.test.mjs`) are in the section above. `tests/petz/test_mods_config.py` covers the
settings' defaults, ranges and refusals, the `menu.options.mods` control key, the runtime configuration block,
the Content-Security-Policy with the feature off (unchanged) and on (only the listed origins), and that every
game Mods module is served.

The request model of IndexedDB in these tests is not the browser's; real IndexedDB, Web Locks, BroadcastChannel,
CSP and CORS are exercised by the browser check below and by the three `check_browser_mod_music_*` checks. Of
those, `check_browser_mod_music_storage` has a fault of its own: its list of served files lacks
`web/shared/browser-file-backup.js`, which the storage module imports, so its page modules cannot load until that
file is added to the list.

### Browser check

`tests/petz/check_browser_mods.py` builds the fixtures (`tests/petz/mod-fixture-build.mjs`: a
static catalog of six releases and local package files), serves the catalog from
this machine on a second origin with CORS, starts the game server with the feature
on and that origin approved, and carries one browser profile through every stage
with real menu, mouse, keyboard and touch input:

1. **No packs.** The start requests `browser-mod-boot.js` and no other Mods module,
   sets no key and contacts no catalog. The window opens from Options > Mods...;
   the views answer Left and Right, the list answers Down, Tab stays inside, Escape
   closes. Search and category filter the five catalog entries. A pack of an
   unsupported type shows its code and no Install. A package that differs from its
   catalog hash is refused with `archive-hash` and a report naming the pack and no
   path. Two hostile local packages (a member path leaving the pack; a skin whose
   bytes are not the hashed ones) are refused. The store stays empty.
2. **Install, update, remove unused.** Installing a skin pack that requires a music
   pack shows both and the download size, publishes one enabled set with its
   lockfile (keys, dependency, catalog address, order) and shows both as Pending
   restart while the running game's song list is unchanged. An older version of a
   third pack is installed, Check for Updates lists the newer one after reading only
   that pack's records, Update replaces it, and both versions are then removed.
3. **Restart and use.** After Restart Now (the game's quit question, save and
   close, then a new page) the song and skin folders hold exactly the shipped files
   plus the pack's two, the start is marked finished and both packs show Enabled.
   The Music Box is taken from the Case with the mouse, its lid opened and its
   button pressed: the Jukebox lists the track by its label, plays it, the mixer
   plays the pack's file, and the box does not treat it as a romance song. File >
   Select Skinz lists the pack's skin; the Case loads it (47 frames, pixels that
   differ from the default's).
4. **Save and reload.** After the game's own close and a fresh page the Case still
   has the pack's skin and the track is still listed. The pack in use cannot be
   disabled (`in-use`); the pack it requires cannot be disabled (`required-by`).
5. **A local package; removal.** An imported package is enabled and, after a
   restart, its skin replaces the first. A skin chosen in the running game protects
   its pack at once; the first pack stays protected until the game has closed and
   saved the new choice. It is then disabled, cannot be removed while this game
   still has it mounted (`in-use-running`), and is removed, with the music pack,
   after the next start; the song and skin folders are back to the shipped files
   plus the remaining pack's. A plain picture then replaces the last pack skin, the
   last pack is disabled and removed the same way, and the store, the key and the
   folders end as they began.
6. **An unfinished start, then damage.** One of two enabled packs is disabled and a
   "starting" note is left for that set, as if the next start had never reached a
   running game: that start loads no mods and shows a notice, the window lists the
   remaining pack as Pending restart and offers Return to Previous Set, which
   publishes the earlier set (both packs) as a new generation; after Restart Now
   both are mounted. A byte of the stored skin pack is then changed in IndexedDB:
   the next start runs, a notice names the pack, its file is absent, the other
   pack's track is present and the window shows Failed validation with
   `file-hash`; the pack is disabled and removed.
7. **Catalog gone.** With the catalog host answering 503, installed packs are
   listed and the Browse view shows the saved list as stale.
8. **Phone sizes.** At 390 × 844 and 844 × 390 with touch, the window lies inside
   the screen without horizontal overflow, and its close button, every button and
   every field is at least 44 pixels high.

Screenshots of the window in each state, the Jukebox and the Case with the pack skin are written beside
`evidence.json`. Run once per runtime:

```powershell
python -m tests.petz.check_browser_mods --runtime worker|main --out <new folder>
```

Both runtimes passed all eight stages with no page errors. The game shipped 19 songs and the default
skin before and after; in between, the folders held exactly the enabled packs' files. The
[Select Skinz](interface-controls.md#select-skinz) check and the Jukebox panel check also pass with the picker's
list and the Music Box label lookup in place.

### Limits of this evidence

- Synthetic packs only; no published catalog, no pack made by a creator's tools,
  no GitHub host. The catalog host is a local static server.
- Touch is emulated in desktop Edge; no phone, Safari or Android Chrome run.
- The store's own quota is tested; a full disk or a browser eviction is not.
- Largest pack exercised: about 1.4 MiB (a skin). Start-up time, memory and frame
  time with large music packs are not measured.
- The skin adapter relies on the original loader's own fallback for a file that
  is missing despite the window's checks; that fallback is the existing skin-import
  behaviour and is not re-proven here.
