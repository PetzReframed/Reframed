# The basket goal's filter stopped the game on a mouse

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

The basket goal's filter stopped the game when a mouse was among its candidates, for every species, because the port's goal target-class queries had no answer for a MouseSprite. This page gives the failure and the fix.

- The goal target-class queries (`native-goal-target-class-queries.js`) answer a
  MouseSprite (`5b7124`) `+240` and `+1e4` with its `4b2670` false, so the
  basket goal's filter no longer stops when a mouse is a candidate.
