# Close stopped on the first live Snow Globe flake

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

Close stopped on the first live Snow Globe flake, because the port treated the flake's self-removal as the generic toy's bare return. This page gives the failure and its cause.

Earlier, the port treated this call as the generic toy's bare
return, so Close stopped on the first live flake. That was a port omission, not
an original defect.
