# A Music Box keeps playing after its lid is shut or it is put away

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A Music Box in the original can replay a cached song that another Music Box loaded and then never stop it, so its song goes on after its lid is shut or the box is put away. This page gives the evidence in the original program, the port's correction and the checks that verify it.

With two Music Boxes in the room a box's
song went on playing with its lid shut, and putting the box back into the Case
did not stop it. It is a defect of the original game's sound cache as the Music
Box uses it, and one box at a time is enough to reach it.

- **Cause:**
  - The game keeps played sound files in one static cache of 80 rows. A row
    holds the file name, the effects, an owner word given by the caller and the
    mixer (`CDxSound`) of the sprite that loaded it.
  - `CDxSound::PlayCachedSound` (`42f520`) replays a row whose owner word,
    effects and file name match and which is not busy. It never looks at the
    row's mixer (`42f589`..`42f5ad`; the function does not use `this`).
  - `XSoundStopMine` (`48c930`, `CDxSound::StopMySounds` `4315a0`) stops only
    the rows whose mixer is the caller's (`4315c5`..`4315d2`).
  - The Music Box plays its song with owner 0 at all three song starts
    (`10001bf0`, `10001d6b` and `10001eeb` push a zeroed register), looping,
    and stops it only through `XSoundStopMine`.
  - So a box that plays a song file another Music Box loaded earlier replays
    that box's row and can never stop it: shutting the lid, the end of the play
    time and going into the Case all call `XSoundStopMine`, which finds no row
    of its own. A mixer's rows also outlive it, so a box taken from the Case
    after another was put away is in the same position, and then no sprite is
    left that could stop the song.
- **Fix:** the Music Box passes its own mixer as the owner word of its song
  (`playSong` in
  [`web/petz/native-music-box.js`](../../../../../web/petz/native-music-box.js)).
  A box then replays only rows it made itself, which are exactly the rows its
  `XSoundStopMine` stops. Nothing else changes: the same calls, random draws,
  events and effects.
- **Effect:** every Music Box has its own sound for a song. Two boxes on the
  same track play two sounds, each started when its box started, and stopping
  one leaves the other. In the original the second box added no sound of its
  own and fell silent, still turning, when the first one stopped. No effect on
  pets, saved files or any other toy's sounds.
- **Evidence and tests:** before the fix, in a browser, the second box's song
  kept looping after its lid was shut, after the box went into the Case and
  15 seconds later, with two boxes and with one box taken out twice. `tests/petz/native-music-box.test.mjs`
  runs two and three boxes over the recovered cache hit and `StopMySounds`
  and failed before the fix; `tests/petz/test_native_music_box.py` pins the original
  instructions; `tests/petz/check_browser_music_box_two_boxes.py` passes in both
  runtimes ([two Music Boxes](../../../testing/music-box-and-mods.md#two-music-boxes)).
- **The same defect in the Enchanted Box** has
  [its own page](enchanted-box-keeps-playing-when-shut.md).
