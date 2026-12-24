# A familiar toy went unnoticed

A baby could glance at a ball it recognized and miss a chance to play because it had no word for the ball yet. If the baby cried for a ball, it could also ignore one the player set down or fail to find one already nearby.

[Entry playback](../../../../web/babyz/entry-playback.mjs) sends a loose toy through the [glance events](../../autonomous-play.md#investigating-an-unfamiliar-toy) before the baby can name it. Familiarity decides whether the baby also investigates. If the toy matches the cry, it passes the [comfort check](../../autonomous-play.md#other-events) even when the draws miss.

Without a new event the [ordinary play search](../../autonomous-play.md#walking-toward-a-toy) can find the nearest loose toy with the same concept. The three kinds of ball share one concept. A favorite with a different concept cannot fill that slot. Choosing the ball gives the baby a chance to pick it up. Finding it alone leaves the cry going.

The [generated room checks](../../../../tests/babyz/idle-goal.test.mjs) cover both glance timings, a released toy and a choice between two balls at different distances. The [installed checks](../../../../tests/babyz/test_installed_event_search.py) compare the event and cry branches and the priority of the matching toy. These checks do not compare a play session with the running original.
