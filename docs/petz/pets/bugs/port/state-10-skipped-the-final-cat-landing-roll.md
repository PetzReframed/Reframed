# State 10 skipped the final cat landing roll

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

After a failed trait-2 landing chance, the port's State 10 skipped the original's final cat roll, because it used an `else if` where the original falls through. This page gives the original branch the port now follows.

The original branch at `50a061..50a0c4` tries the final cat roll/traits after a
failed trait-2 landing chance. The port now preserves that fallthrough rather
than skipping it with an `else if`. Earlier successful choices still select
`0x7e` directly; dogs skip the final cat roll. This is a source-parity port
correction, not an original-game bug fix.

`node --test tests/petz/native-pet-state10.test.mjs` passes nine tests. The new
regression first failed with a missing final roll and action `0x7d` instead of
`0x7e`; its eight deterministic cases check exact RNG/query/action order,
the final 25-percent boundary, all three trait boundaries, dogs, and successful
first chances for both species. Existing floor/high-fall coverage remains green.
`python -m unittest tests.petz.test_native_pet_state10` passes three original-source
checks with `PETZ_GAME_DIR` set to the installed original data directory; the
new check pins the failed-roll fallthrough and species/RNG branch directly.
No original executable is run and no additional browser acceptance is claimed.
