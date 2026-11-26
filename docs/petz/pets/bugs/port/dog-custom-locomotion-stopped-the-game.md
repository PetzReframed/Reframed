# A dog's custom locomotion stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

Dogs' custom locomotion (`+550`) was one of the stops that a static sweep and the scene soak found and fixed. This page gives the three slots it calls, as the original implements them.

- Dogs' custom locomotion (`+550` `528f60`) uses `+560`
  GetMyLocomoteFuturePt (`529800`), `+554` GetNumFramesInJumpOrSkid (`529150`:
  0x31 → 15, 0x33/0x3c → 9, 0x3b → 7, 0x3d → 8, others 10) and `+558`
  ComputeCatchToyStuff (`5291c0`): a leap catch when the angle is above 96, the
  target is higher and under 400 away and the live action matches the mapped
  run action; otherwise a run catch within 31 of facing.
