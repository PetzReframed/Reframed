# A pig's emotion update stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

The port gave a pig's state-9 emotion update a temporary frame four bytes too small for its reference, so the update stopped the game when either emotion branch succeeded. This page gives the failure, its cause, the fix and the regression check.

Pig's state-9 emotion update uses `0xf8` bytes for its projected temporary
frame, including the complete 16-byte reference at `+0xe8`. The previous
`0xf4` allocation caused a game stop when either emotion branch succeeded.
This was a port allocation error: the original `Pig.dog` routine
`100022a0..1000290a` uses separate argument pushes and valid local storage.
Completed emotion tokens are also destroyed before releasing temporary
storage on a native exception, matching the original unwind handlers.
Trait gates, chance draws, subject selection and saved-pet formats are
unchanged. See [Pig environment regression](../../../testing/pigs-and-bunnies.md#pig-environment-emotion-references).
