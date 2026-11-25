# A pet's footsteps in the Editor stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A pet walking in the Editor stopped the game, because the six footprint letters that the Editor's PlayFootstep copies were missing from the port's recovered static bytes. The long-play soak found it; this page gives the cause, the fix and its test.

- Area_Editor::PlayFootstep (`1000ee80`) copies the six footprint letters
  `"\0CDSW\0"` from Editor.env `24d54`. They were not among the Editor's
  recovered static bytes, so a pet walking in the Editor stopped the game.
  `native-editor-globals.js` holds them.

## Tests

- `tests/petz/native-editor-globals.test.mjs`: "Editor footprint letters 24d54 are
  the original module data".
