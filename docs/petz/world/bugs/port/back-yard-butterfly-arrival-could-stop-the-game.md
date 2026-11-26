# The Back Yard's arriving butterfly could stop the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The Back Yard's butterfly arrival had the same missing host cast service as the Adoption Center's. The long-play soak found it; this page gives the fix and its test.

- The Back Yard's butterfly arrival (Back Yard.env `1000248a..100026bc`) had
  the same missing cast; `native-back-yard-lifecycle.js` returns the loaded
  butterfly the same way.

## Tests

- `tests/petz/native-back-yard-area.test.mjs`: "a Back Yard butterfly arrives without
  a host cast service".
