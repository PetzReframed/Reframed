# A pet picking up at the Enchanted Box or Haunted Box stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

A pet whose pickup (State 24 or State 18) targeted the Enchanted Box or the Haunted Box stopped the game, because the port had no outer route for the two box classes. This page gives the failure and the fix; the original routines and the tests are in [Changes that came out of these measurements](../../../testing/performance-drawing.md#changes-that-came-out-of-these-measurements).

The port had no outer route for these targets and stopped the game; both states now recognise
the two box classes, and an unknown target still fails with the callback and receiver named.
