# The shower sound can start three times at once

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

On the first update after the Salon's water starts, the original can play shower sound 2 three times. This page gives the evidence in the original program; what the port does about it is not recorded yet.

*Verified from the bytes; not observed.* On the first update after the water
starts, stage 1 plays shower sound 2 once when the head's strip has played
out, once more in the inlined group lookup and a third time in the head's own
lookup before `StartA` plays.
