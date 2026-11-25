# The Red Toy Car's saved horn is never read back

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Red Toy Car saves its horn under one key and reads it back under another, so every restored car chooses its horn again. This page gives the evidence in the original program, the port's correction and the checks that verify it.

The Red Toy Car module's destructor (`10001300`) saves its horn choice (`+3c74`)
under the key `"%s %d's Beep"`, built from the toy's name and ID. Its
InitToyExtraCode (`100014e0`) reads the value back under `"%d's Beep"`, with
the ID only. The read never matches the written key, so every restored car
chooses its horn again.

[Red Toy Car properties](../../../../../web/petz/native-red-toy-car.js)
read the writer's name-and-ID key first, then fall back to the ID-only key, so
a value written in either form can be read.
`tests/petz/test_native_red_toy_car.py`
(`test_original_beep_writer_and_reader_use_different_exact_keys`) pins both
format strings. The `tests/petz/native-red-toy-car.test.mjs` round-trip and legacy
key cases cover the correction. An abrupt browser refresh still re-chooses the
horn, because only the destructor saves it, as in the original. Save-file
layouts are unchanged.
