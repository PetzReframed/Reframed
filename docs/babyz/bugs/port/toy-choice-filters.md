# Idle play ignored toy values

A baby could choose a toy that the original game would have skipped. The house drew the chance for one of two searches and then used the same list for both.

During [ordinary play](../../autonomous-play.md#walking-toward-a-toy), the baby first tries a favorite. If the search continues, a roll below 50 allows any familiar, loose toy of the right kind. Otherwise each of the four values at positions 15, 16, 18 and 31 must be zero or negative. Two copies of the same toy can have different values in a saved room.

The [generated room tests](../../../../tests/babyz/idle-goal.test.mjs) cover the boundary between 49 and 50, each value separately, a favorite and a search with no matches. The [original instruction checks](../../../../tests/babyz/test_installed_event_search.py) follow the selector through the loop that rejects a toy on the first failed comparison.
