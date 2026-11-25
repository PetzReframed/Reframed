# A failed sound start writes past the sound cache

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

When the HMI sample start fails after a new sample load, the original Oddballz program writes the retirement flag past the end of its sound cache instead of to the chosen row. This page gives the evidence in the original program, the port's correction and the checks that verify it.

If HMI sample start fails after a new sample load, 1018:1ded uses SI after
the LRU scan has left it at 40. The store at 1df8 therefore writes the
retirement flag beyond the cache instead of to the chosen row. A cache hit
retains its valid SI index. Surrounding start and callback operations use
the saved selected row at local_12, written at 1ca7 for the new-load path.

`web/oddballz/sound-admission.js` uses that selected row for this failure store.
It retains the original prior owner-ID writes, active-count increment and
callback-count decrement. Focused failed-start regressions cover cache hits,
new loads and a nonzero selected row, so neither row zero nor the resource ID
can substitute for the cache index. Static instruction evidence is from WAD
SHA-256 `2f189e93ef49aafb9b03448cac9c067cb13686652ec998037397890dc5b79f1c`.
The original executable was not run; this identifies an out-of-bounds source
write, not an observed original-device crash. It affects no Petz save formats.
See [component evidence](../../testing/components.md#oddballz-mode-1-construction-and-sound-admission).
