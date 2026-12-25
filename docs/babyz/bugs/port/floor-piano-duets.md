# Holding a Floor Piano key silenced the baby

Holding or sliding a finger across the [Floor Piano](../../toys.md#the-floor-piano) used to swallow a baby's notes. The listener missed both the sound and the event that identifies the musician. Even a press between keys could keep a crawling baby from sounding a note.

In the original, cue 6 of state 39 calls `HitPiano` (`0x60657e–0x60665d`). Both that routine (`0x633b97`) and `SetUsed` (`0x633b57`) call `play_key` and set the release timer to four. The note sounds, counts toward event 17 and replaces the active key (`0x63439e–0x634775`). The next update reads the button before counting down the timer (`Oberon::Run`, `0x5f32b4–0x5f32e7`). The Floor Piano module plays a different key under the finger (RVA `0x1594–0x16eb`) and releases the keys on the last update of the timer (RVA `0x1440–0x1517`).

The [toy controls](../../../../web/babyz/intercom.mjs) now let the baby strike during a press. The held finger's update handles the four-step countdown, including a last chance to play another key before release. Only the player's notes count toward [joining a jam](../../autonomous-play.md#playing-music). Lifting the piano still interrupts the music.

[Piano tests](../../../../tests/babyz/floor-piano.test.mjs) cover a shared third note, a second strike on the same key, sliding, a crawl, leaving the keyboard, cancellation and pickup. The installed checks compare the [baby's calls and update order](../../../../tests/babyz/test_installed_play_music.py) and the [piano module's instructions](../../../../tests/babyz/test_installed_toys.py). Relative timing between browser callbacks has not been compared with a running original game.
