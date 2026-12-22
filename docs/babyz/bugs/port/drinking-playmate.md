# Playmates interrupted a bottle feed

A baby taking the Milk Bottle on the floor keeps a floor position throughout the feed. The house excluded spoon feeding and eating from partner selection but missed the active bottle state. Another baby could target the drinker with a toy and interrupt the feed.

The [playmate check](../../../../web/babyz/entry-playback.mjs) now checks for the bottle state on either participant. Waiting to take a turn with the bottle uses a separate check. The [two-baby regression](../../../../tests/babyz/idle-goal.test.mjs) covers both selection during a feed and selection after release. This follows the house's feeding rule. An equivalent filter in the original game has not been verified.
