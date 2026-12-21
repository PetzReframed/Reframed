# Practice ended without a chance to learn at stage six

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A baby that learned to stand in the house could practice indefinitely across visits without taking a first step. The house let the baby leave the [original balance loop](../original/standing-practice-at-stage-six.md) after 30 seconds, but always ended the attempt before the fall that gives a chance to learn.

**Port fix.** Give the baby space to [practice](../../autonomous-play.md#standing-practice). At the first completed balance once the plan reaches 30 seconds, [playback](../../../../web/babyz/entry-playback.mjs) gives stage 6 one chance at a stage 7 fall. A missed draw ends the attempt. A pickup or another waiting goal can still interrupt the balance or fall without a gain.

The 30-second cutoff is the port's choice, using the walking plan's retry threshold. The draws come from the next stage. A 30% chance picks a fall from 510, 503 and 511. With help, a second 10% test must also pass. Only a completed fall gets the ordinary 40% chance to advance, or 30% with help. The baby then returns to its other activities. Later attempts at stage 7 can lead to step practice at stage 8.

[Generated checks](../../../../tests/babyz/idle-goal.test.mjs) cover the cutoff, three falls, the gain threshold and interruptions. The [installation comparison](../../../../tests/babyz/test_installed_locomotion.py) checks where the original sets movement stages and how stage 7 chooses a fall and a gain.
