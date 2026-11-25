# The Adoption Center's butterfly could stop the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The Adoption Center's random butterfly arrival asked for a host cast service that the production page does not have, so the Adoption Center, and entering the Editor through it, could stop the game. The long-play soak found it; this page gives the cause, the fix and its test.

- The Adoption Center's random butterfly arrival (Adoption Center.env
  `10002f18..10003120`: DLLNew(2, Flowers.toy, 1), then the RTTI cast from
  XDownload to ToySprite) asked for a host cast service that the production page
  does not have, so the Adoption Center (and entering the Editor through it)
  could stop. The butterfly (Sprite_BFly_X1) is a ToySprite, so the cast returns
  it; `native-adoption-area-update.js` does this for a known toy class, as
  the Arabia, Beach and Fantasy Castle lifecycles do.

## Tests

- `tests/petz/native-adoption-area-update.test.mjs`: "a loaded butterfly is admitted
  without a host cast service".
