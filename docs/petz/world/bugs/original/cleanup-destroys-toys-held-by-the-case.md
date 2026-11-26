# Toys held by the Case are destroyed

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Cleanup skips toys whose holder chain leads to the Case and then deletes every toy the Case sprite holds without recording a row, so a toy left resting on the Case is lost unless it already had one. This page gives the evidence in the original program; what the port does about it is not recorded yet.

*Verified for the code.* A toy whose holder chain leads to the Case sprite is
skipped by the passes (`+1bc`, `4a7bb0`). The last step, `DestroyAllToys`
(`4e31a0`), then deletes every toy the Case sprite holds without recording a
row for it. A toy left resting on the Case is gone after Cleanup unless it
already had a row.
