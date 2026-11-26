# The Music Box ignores the second press of a double-click

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Music Box tests only an ordinary press, so the second press of a double-click cannot operate its button. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The original window procedure handles `WM_LBUTTONDBLCLK` by setting
Application `+2e` and clearing ordinary left-down `+2c` (`403d0b..403d0f`).
The input prelude copies that pulse to Shell `+2ee`. Music Box RunClicks
(`10001a10..10001cef`) tests only the ordinary fresh-left edge at
`+2da/+2db`, so the second press cannot operate its button.

Music Box RunClicks now also accepts a fresh left-double edge at
`+2ee/+2ef`, with its existing ownership, Area and open-button checks.
Held double history and right-double input do not advance the song. The
shared native distinction between ordinary and double-click gestures remains.
The composed original-source proof and the regression that fails before this
correction are recorded under [Music Box testing](../../../testing/music-box-and-mods.md#music-box-short-and-double-click-input).
