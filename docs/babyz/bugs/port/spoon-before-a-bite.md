# An empty Spoon stayed straight near a baby on the floor

[Documentation](../../../README.md) · [Babyz](../../README.md) · [Feeding](../../feeding.md)

With one baby on the floor, the house looked for the Spoon in an active feeding action. This missed the turn toward a mouth or bowl while the player was still preparing the first bite. A seated baby and a group already used the Spoon in the player's hand.

The [floor update](../../../../web/babyz/entry-playback.mjs) now looks at the held Spoon whenever the pose supplies a mouth point. The [generated test](../../../../tests/babyz/idle-goal.test.mjs) checks the first two turns, release and absence of a meal. The [installation check](../../../../tests/babyz/test_installed_feeding.py) follows the original hand-only target search in `RunUpdateTugging`.
