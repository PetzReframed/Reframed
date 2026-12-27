# Music and playmates

A listener on a couch or in a crib missed an unfamiliar baby's first note because [the room](../../../../web/babyz/entry-playback.mjs) checked whether both babies could play together on the floor. An introduction has less restrictive rules. The listener can stay seated and the musician can respond. A sleeping listener still takes no part.

When [a dancer looks for a partner](../../autonomous-play.md#reacting-to-music), the original checks a flag on the other baby's current plan, whatever that plan is. The throw plan sets this flag when it records a hit (`0x578cb2`). The dancer skips that playmate until the plan ends. A miss leaves the playmate available. Plans that test whether to cry while reaching start with a fresh flag when they reuse a slot.

[Generated groups](../../../../tests/babyz/idle-goal.test.mjs) cover a listener on each ledge and a third baby dancing during a hit or miss. Installation checks cover the [first note](../../../../tests/babyz/test_installed_event_search.py), [throw](../../../../tests/babyz/test_installed_goal_manager.py) and [choice of partner](../../../../tests/babyz/test_installed_music_goal.py). They do not measure the timing of a full group in the running original.
