# The first butterfly in the Back Yard stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The flower's butterfly count and the Back Yard's flower check ask every scene sprite `+68`; the port sent those calls to a router with no route for the Back Yard leaves, so the first butterfly stopped the game. This page gives the failure, its cause and the fix.

- The flower's butterfly count (`10002940`) and the scene's flower check
  (`1000248a`) ask every scene sprite `+68` (`XSprite::GetShouldIBeDeleted`)
  through `AdjMatch`. The port sent those calls to the goal filters' child
  router, which has no route for the Back Yard leaves, so the game stopped
  when the first butterfly came. They go through the social-object
  router, as the Sled filter's do.
