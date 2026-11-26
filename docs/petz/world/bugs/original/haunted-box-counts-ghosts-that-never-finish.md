# The Haunted Box counts ghosts that never finish

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

The original Haunted Box counts its ghosts in one module-wide number that only a ghost floating out of range takes off again, so once three ghosts were deleted another way no box sends up ghosts until the module is loaded afresh. This page gives the evidence in the original program; what the port does about it is not recorded yet.

*Verified for the code; not observed.* The box sends up at most three ghosts at
a time, counted in one module-wide number. A ghost adds one when it is built
and takes it off again only when it floats out of the range y -70 to 850 and
deletes itself. Its destructor leaves the count alone, so a ghost deleted any
other way (for example with the scene it flies in) is still counted, and once
three are counted that way no box sends up ghosts again until the module is
loaded afresh.
