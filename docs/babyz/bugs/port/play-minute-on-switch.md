# Changing playmates delayed the fifth minute

A baby with four minutes of play could spend the next minute in the house without learning to grasp. Each change through **Play Together**, a switch of babies, a trip to Grandma's House or a new appearance restarted the count toward the next minute.

The original [development check](../../autonomous-play.md#the-development-stages) runs when the shell reaches a multiple of 840 updates. All babies in the room see that same boundary. A baby left behind in a crib misses any minute that passes while it is away.

[House storage](../../../../web/babyz/storage-page.mjs) passes the current position in the minute through the tab's session storage when an in-game action rebuilds the page. The receiving house reads it once for the expected baby on the same launch day. The [new group](../../../../web/babyz/entry-playback.mjs) shares that position. Each baby's completed minutes, skills and care timers remain independent. An ordinary page load, a backup restore or a switch without session storage starts a fresh partial minute.

[Generated house tests](../../../../tests/babyz/babyz-storage.test.mjs) change the group and appearance, check the day and household, and cross the minute boundary. A [feeding check](../../../../tests/babyz/kitchen-feeding.test.mjs) starts one update before that boundary and verifies that the baby can then take a toy.
