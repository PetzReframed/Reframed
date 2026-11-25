# A dog looking for something to bury stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

`FindBuryToy` (Pet `+844`) was not ported, so a dog whose bury goal searched without a target stopped the game in the Back Yard. This page gives the failure, its cause and the fix.

- `FindBuryToy` (Pet `+844`, `571e50`) was not ported. The bury goal's filter
  (`537da0`) calls it when a dog searches without a target where burying is
  allowed, so the game stopped in the Back Yard. It is ported in
  `native-pet-play-selection.js`: on a 50% roll adjective 8 ≤ 99; otherwise
  adjective 2 = 29 or 2 = 4 (taken on a 75% roll, the first on a 50% roll when
  both exist), else adjective 8 ≤ 99 with 15, 16, 18 and 30 ≤ 0, each through
  `GenericFindToyMatch` (`+83c`).
