# Font packets made with the Hebrew code page stopped the game on accented names

[Documentation](../../../README.md) | [Shared formats](../../README.md) | [Bugs](../../README.md#bugs)

Font packets made on a machine with code page 1255 took the MS Sans Serif, System and DEFAULT_GUI_FONT glyphs from the Hebrew font files and marked 54 bytes complex, so a pet named with an accented letter stopped the game when its name was first drawn on the Case. This page gives the failure, its cause and how the packets made since differ from those.

- The packets made before, on the same machine without the measures of
  [Fonts](../../asset-layout.md#fonts), recorded code page 1255: their MS Sans
  Serif, System and DEFAULT_GUI_FONT glyphs came from the Hebrew files, with Hebrew letters and points at
  0xC0-0xFF, and 54 bytes were marked complex, so the font platform refused any run with an accented letter: a
  pet named with one stopped the game when its name was first drawn on the Case (tried on both runtimes).
  Compared with those packets: the Arial and Times New Roman fonts are unchanged in all 256 glyphs; every font's
  metrics (height, ascent, descent, leadings, overhang) and the smoothing tables are unchanged; DEFAULT_GUI_FONT
  changed in exactly the 74 bytes whose character differs between the two code pages (0x8A, 0x8C, 0x8E, 0x9A,
  0x9C, 0x9E, 0x9F, 0xA4, 0xAA, 0xBA, 0xC0-0xFF); the 15 MS Sans Serif fonts changed in those 74, in the control
  bytes 0x00-0x1F and 0x7F (another default glyph) and in 0x80, 0x82-0x89, 0x8B, 0x93-0x99, 0x9B and 0xB8 (0x91
  too at 16 pixels), where the Western file differs from the Hebrew one (which has glyphs for them); System
  changed in the 74, in 0x01-0x0F and 0x7F, in the same 0x80-0x9B bytes and in `<` and `>` (6x9 with advance 8;
  5x7 with advance 7 in the Hebrew file), 0xA1, 0xBE and 0xBF. All other printing ASCII is identical in every font.
