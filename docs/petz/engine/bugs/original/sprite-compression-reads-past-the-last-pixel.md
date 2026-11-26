# Sprite compression reads beyond the last source pixel

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

The original sprite encoder reads the next pixel before it checks for the end of the frame, so a frame that ends at the last pixel of an exactly sized bitmap is read one DWORD past its allocation. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original XSprite encoder at `0x43b420..0x43b67f` reads the next pixel before
checking whether the current run has consumed the frame or reached its row
boundary. The opaque path reads at `0x43b4c2` before its remaining-count check at
`0x43b4e4`; the transparent path repeats this ordering at `0x43b563` and
`0x43b57f`. A frame ending at the last pixel of an exactly sized DIB therefore
reads one DWORD beyond its pixel allocation. That value is discarded when the
subsequent boundary check ends the run.

[Sprite pixel encoding](../../../../../web/petz/native-sprite-pixel-encoding.js) checks the run,
remaining-pixel and row bounds before reading the next pixel. This removes the
invalid read without supplying a padding pixel or changing the encoded bytes.
Alpha classification, black transparency, 128-pixel run limits, row boundaries
and payload ownership retain their original behavior.

[Encoding regressions](../../../../../tests/petz/native-sprite-pixel-encoding.test.mjs) cover an
exactly sized one-pixel DIB, mixed transparent and opaque runs, row limits,
existing-payload append and allocation failure. [Original executable
evidence](../../../../../tests/petz/test_native_sprite_pixel_encoding.py) pins the complete
encoder and both offending instruction sequences. The correction does not
change `.pet`, `.dog` or `.cat` formats.
