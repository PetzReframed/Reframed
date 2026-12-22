# Floor sitting always played the first script

A baby could use either sitting motion when it first entered the house. When it sat down again on the floor, it always played the same motion. This affected babbling, looking around after landing and the [entry follow-up](../../autonomous-play.md#fresh-entry).

The [house preparer](../../../../tools/babyz/entry_animation.py) now lists all four scripts of action 2 for floor sitting. Three share one set of frames. The fourth reuses the alternate entry frames. [Entry playback](../../../../web/babyz/entry-playback.mjs) chooses once for each play and uses the existing transition into state 24 when needed. Limited previews without separate transition frames keep their combined animation.

The [generated checks](../../../../tests/babyz/idle-goal.test.mjs) cover both motions from state 24, the transition after landing and a return from state 13. The [installed check](../../../../tests/babyz/test_installed_crawl.py) compares the four scripts, the separate transition and the lift from the alternate pose. The browser still draws from its own generator, so the [sequence of choices](../../autonomous-play.md#metascripts) can differ from the original.
