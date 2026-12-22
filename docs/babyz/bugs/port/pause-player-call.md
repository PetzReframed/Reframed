# A baby sitting between activities never called to the player

When a baby pauses after a reach, a throw or a standing attempt, listen for a call to the player. A newborn makes a sound. As speech develops, the baby can try a syllable and later say the whole word. The house used to play the sitting motion and skip the call.

**Original behavior.** Goal 19 can play action 48. Each of its three scripts has a 30 percent block with a 50 percent chance of cue 25 inside. After advancing the script, `BabySprite::PopScript` checks that cue and makes a further draw against the urgency of drama variable 0 (`0x588a75–0x588ab8`). On success it requests concept 31 with the current tone and drama variable 0 (`0x588aba–0x588ac8`). A dirty diaper can replace the entire action with 695.

**Port fix.** [Entry playback](../../../../web/babyz/entry-playback.mjs) reads the cue once after the floor script advances. The call uses the same request as [picking up a baby](../../autonomous-play.md#the-voice-off-the-floor). A waiting sound keeps its place. With an empty slot, `RequestBabyVocalization` (`0x4351e4`) chooses the word and applies the baby's speech stage once. The voice has already taken its turn in this update, so the new call can start on the next one. The final syllable counts toward later requests for the player for 420 shell frames, including time away from the room.

The [original comparison](../../../../tests/babyz/check_installed_action_scheduler.py) checks the three scripts and the request. [Generated cases](../../../../tests/babyz/idle-goal.test.mjs) play the first script at speech stages 0, 1, 4 and 7 and cover the 50 percent boundary, a recent call and a waiting sound.
