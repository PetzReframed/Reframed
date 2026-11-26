# A history sample in the future blocks that tag

[Documentation](../../../../README.md) | [Engine](../../README.md) | [Bugs](../../README.md#bugs)

The original moves a reloaded pet's history times forward by the days it was away, which can leave a sample later than the clock, and then records no new sample of that tag until the clock passes it. This page gives the evidence in the original program; what the port does about it is not recorded yet.

*Verified.* A pet loaded two or more days after its last save has its history
times moved forward by (days − 1) days (`4d8150`,
`VeterinaryHistory::SynchTime`). Saved again and reloaded, a sample can end up
later than the clock. `VeterinaryHistory::Record` (`4ee5a0`) skips a new sample
while now − last ≤ 60, so no sample of that tag is recorded until the clock
passes it.
