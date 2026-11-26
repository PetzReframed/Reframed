# Locomotion state 4 stopped at an unported branch

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

A pet whose trait 8 is below 25 reaching action 20 in locomotion state 4 stopped the game at a branch the port had not ported. This page gives the failure, its cause and the fix.

State 4 also stopped at an unported branch (`5267c3..5267f4`:
action 20 of a pet with trait 8 below 25 becomes `PickFrom3(0x17, 0x18, 0x18)`),
now ported.
