# The Editor opening a playscene with missing pictures stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The Editor stopped the game when it opened a playscene whose picture file was missing, because the port reached an asynchronous platform intent inside a synchronous task. The playscene checks found it; the check that covers it is in [The Editor opens a playscene whose pictures are missing](../../../testing/playscene-editor.md#the-editor-opens-a-playscene-whose-pictures-are-missing).

- *Fixed.* The Editor stopped the game when it opened a playscene whose picture
  file was missing ("Native synchronous task reached an asynchronous platform
  intent"): [the Editor opens a playscene whose pictures are missing](../../../testing/playscene-editor.md#the-editor-opens-a-playscene-whose-pictures-are-missing).
