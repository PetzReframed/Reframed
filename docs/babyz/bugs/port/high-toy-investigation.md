# A raised toy escaped a baby's curiosity

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

[Entry playback](../../../../web/babyz/entry-playback.mjs) tested the floor boundary before offering the baby a chance to learn a toy's class. Raising a toy could cancel that first look even when the player was still holding it close.

[Investigation](../../autonomous-play.md#investigating-an-unfamiliar-toy) now checks the room bounds separately. The original plan's first draw comes before its walk. For a high toy the page goes on to the watch only when the baby can already reach it. The floor point below an unreachable toy could otherwise keep the baby walking in place. The original plan can retry after a failed watch.

The [activity checks](../../../../tests/babyz/idle-goal.test.mjs) raise a toy before and during the approach. The [goal checks](../../../../tests/babyz/goal-manager.test.mjs) keep a high toy close enough to watch.
