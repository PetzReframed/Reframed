# Sunbathing ignores which rectangle it picked

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

When the area has a Region modifier, the original Plan 95 `sunYourself` overwrites the random rectangle index it drew before the call, so that choice goes unused. This page gives the evidence in the original program; what the port does about it is not recorded yet.

*Verified.* Plan 95 `sunYourself` draws a random rectangle index from the scene's
permission list. When the area has a Region modifier, the original overwrites
the index register before the call, so the modifier receives only `+30` and
the random index goes unused.
