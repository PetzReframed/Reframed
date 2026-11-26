# A dog given an event with a target stopped the game in the bury filter

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

The port's bury filter sent the pet's `+35c` and the target's `+1c` to a router that does not answer them, so a dog given an event with a target, such as the Watering Can's, stopped the game. This page gives the failure, its cause and the fix.

- The bury filter sent the pet's `+35c` and the target's `+1c` to the
  social-object router, which answers only `+68` and `+18c`, so a dog given an
  event with a target (the Watering Can) stopped. They go to the pet target
  gate and the goal target types, as the other filters do.
