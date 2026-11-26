# Weather Effects preference is restored at startup

[Documentation](../../../../README.md) | [Interface](../../README.md) | [Bugs](../../README.md#bugs)

General Options saves Weather Effects, but the original never reads the option back, so weather is on again at every start. This page gives the evidence in the original program, the port's correction and the checks that verify it.

*Verified.* General Options' OK writes the Weather Effects box to the option
"Weather Enabled" (`40b8d8`), but nothing reads that option back: its string
(`63b66c`) has no other reference in the EXE or the scene modules. The
ShlGlobals constructor sets `+4f8` to 1, so weather is on again after every
start. "Day-Night Mode", written beside it, is read back by the day/night
controller (`4ace60`).

Reframed restores the saved preference during active startup.
The original day/night controller behavior is unchanged.

General Options saves Weather Effects, but the original enables it again on
startup. The verified executable's constructor (`478ca9`) sets ShlGlobals
`+4f8` to 1. The "Weather Enabled" string (`63b66c`) has one pointer reference,
at `40b8d4`, in the OK path that writes one byte through `477ab0` (`40b8d8`).
Shell startup (`4795c0..479b3d`) omits the matching read.

Reframed restores that existing option during active Shell startup, before
runtime/world initialization. Saved 0 and 1 are accepted; a missing, failed
or invalid read retains the constructor default. Startup does not rewrite the
stored value. Weather timers, day/night behavior, particle construction, RNG
and the option format are unchanged.

The regression fails before the correction with saved 0 restored as 1.
The focused startup/options/storage suites pass 21 tests; 12 original-source
tests pin the constructor, lone string reference and original OK write.

Both General Options browser runtimes store 0, restore native `+4f8=0` in a
fresh page, show the unchecked dialog control and retain it after Cancel.
Those tests close browser contexts. Separate Temple worker/main checks also
retain Weather Off after refresh and finish native Close with zero owners;
see [General Options tests](../../../testing/options-and-windows.md#options-general-options-and-screen-saver-options)
and [Temple precipitation](../../../testing/rooms-back-yard-and-asian-temple.md#asiantemple-visible-precipitation).
