# The Surprise's lid and Bubble Maker kept stale rectangles

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

After a Case take-out the Surprise's lid and Bubble Maker kept their fill-time rectangles off the top of the screen, because the port passed the caller's 0 instead of the present's own force argument. This page gives the failure, its cause, the fix and the checks that verify it.

The port first
passed the caller's 0 from UpdateFilmstripAndRect (`4a7f70`), so after a Case
take-out the lid and Bubble Maker kept their fill-time rectangles off the top
of the screen, and the lid lifted only from that stale rectangle. Fixed
(`tests/petz/native-surprise-lid-rect.test.mjs`,
`tests/petz/check_browser_native_surprise_lid_rect.py`, worker runtime).
