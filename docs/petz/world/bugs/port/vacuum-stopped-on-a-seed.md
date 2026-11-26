# The Vacuum stopped the game when it reached a seed

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The Vacuum deletes each eligible toy through its `+6c`, and the port's toy update router had no route for the seeds and other small toys, so the game stopped when the Vacuum reached one. This page gives the failure, its cause, the fix and the checks that verify it.

- **Suction of seeds and other small toys (fixed):**
  the Vacuum deletes each eligible toy through its `+6c`
  (`SetShouldIBeDeleted`). Every seed and seed box, the Cheese crumb, the
  three feathers, Snowballz and dug dirt hold the inherited Petz 5 `4a85e0`
  there (ordinal 6251; the Petz 4 Exotic seeds and the Petz 3 Sunflower seed
  import the same ordinal, at Petz 3 slot `+68`). The toy update router had no
  route for them, so the game stopped when the Vacuum reached a seed. Evidence:
  `tests/petz/native-reported-toy-crashes.test.mjs`,
  `tests/petz/test_native_reported_toy_crashes.py` and the worker real-input check
  `tests/petz/check_browser_reported_toy_crashes.py`.
