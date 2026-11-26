# A due litter with the Hart still in the room stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

A natural mating's Hart still in the room when a due litter took its mother to the Nursery stopped the game at the Area exit, for cats and dogs as well as pigs and bunnies. This page gives the failure and the fix.

- Area exit (`native-area-activation.js`) treats a natural mating's Hart
  (`5bb3d8`) like the other plain actors (`+1b0` `4098f0` bare RET,
  `+10`/`+1c`/`+20` `4b2670` false, `+18c` `4206c0`). It is still in the room
  when a due litter takes its mother to the Nursery, and stopped the game
  there.
