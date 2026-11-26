# A sleepy pet stopped the game in locomotion state 4

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

The port of locomotion state 4 lacked its asleep branch, so a sleepy pig stopped the game, and so could a sleepy cat or dog. This page gives the failure and the fix.

- Locomotion state 4 (`524f70`) has its asleep branch `526f9b..526fd0`:
  when `+18c(1)` is 1 and the pet is asleep (`+310` AreWeAsleep `57e4c0`), it
  calls `+3bc` and then `+8c4` (PushDogAction `57d530`) with action `0xbc` if
  the local distance is below twice `+3e04`, else `0x54a`, and skips the
  `+8b8` selection. A sleepy pig reached it and stopped the game.
