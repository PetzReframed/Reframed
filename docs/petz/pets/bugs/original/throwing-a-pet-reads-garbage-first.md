# Throwing a pet reads garbage first

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

Before its first completed script, the original State 65 (`thrown`) reads a floor point from stack memory that nothing initialized. This page gives the evidence in the original program and what the port does with it.

*Verified.* State 65 (`thrown`, `576070`) is where the player flings a pet with
the mouse. Before its first completed script, the floor check reads a point
from stack memory that nothing initialized, so the original uses whatever bytes
were there. The port keeps that point in a stack provider that supplies zeros.
