# A jam stopped in the middle of a score

Two babies could be taking turns at the [Floor Piano and Drum](../../autonomous-play.md#playing-music) when one stopped and the other followed. After 420 updates, each baby had a 3% chance to quit every time an action ended. That included short rests between notes.

In `BabyStatePlayMusic::Execute`, field `0x54e8` above zero marks a jam. State 39 saves the result before choosing the next beat and tests it again after the instrument cues (`0x6062ce–0x6062e6`, `0x606662–0x606683`). A jam skips the solo timeout. When the leader runs out of notes, it has a 25% chance to stop. Otherwise it starts another score. A follower who finishes first waits in the current posture (`0x606408–0x6064aa`). Picking up a musician still ends the other babies' parts.

[Entry playback](../../../../web/babyz/entry-playback.mjs) also used to advance every queued rest or strike after reading the cues. A strike could lose a sound on its first frame. `PickNextJamMusicalScript` reads a new strike before the cues if the previous action finished. A rest waits for the next update (`0x608e5f–0x608f0c`). When a rest has already shown on the beat, the strike follows one update later. The remaining beats keep their deadlines.

[Generated cases](../../../../tests/babyz/idle-goal.test.mjs) give a pianist and a clapper a score of 37 rounds and check both parts after update 420. A shorter score checks the first frame of a strike, the rests at the clap deadlines and the return to the beat. The [installation comparison](../../../../tests/babyz/test_installed_play_music.py) checks the branch around the timeout and the order of the script and cue calls. These checks do not measure audio latency in a browser or the running original game.
