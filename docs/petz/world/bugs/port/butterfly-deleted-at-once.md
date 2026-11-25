# A butterfly at the end of its life was deleted at once

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A butterfly at the end of its lifetime read the Shell's screen rectangle as a number, so an on-screen butterfly was deleted at once instead of fluttering off. This page gives the failure, its cause and the fix.

- A butterfly at the end of its lifetime tested the screen with the Shell's
  `+2ac` rectangle read as a number. The Shell record names it
  left/top/right/bottom, so an on-screen butterfly was deleted at once instead
  of fluttering off. It reads the named rectangle.
