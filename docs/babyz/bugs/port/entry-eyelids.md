# The entry pose missed its first eyelid expression

In the original, each of the three starting places selects a different pose and follow-up. All three pass zero for the last argument of goal 8 (`0x5862a2`). Its plan asks for the sad eyelids on its first update (`0x56bf45–0x56bf62`). The baby's mood, mouth and eyebrows can still give a quite different impression.

The [playback](../../../../web/babyz/entry-playback.mjs) used to begin with the follow-up already queued, skipping that request. Now the first update of an animated entrance applies it after the regular facial expression. Later updates let new expressions take over. Reduced motion skips the entrance.

The [installed check](../../../../tests/babyz/test_installed_eyelids.py) follows the argument through both token constructors. The [playback check](../../../../tests/babyz/emotions.test.mjs) verifies the order of updates and the [group check](../../../../tests/babyz/idle-goal.test.mjs) covers each starting place. Timing in a running original game has yet to be compared.
