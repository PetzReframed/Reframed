# A pet that lets go of a spray bottle sprays it

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

In the original a spray bottle sprays whenever anyone lets go of it, so a pet that puts a bottle down or uses it sprays the pets around it, itself included. This page gives the evidence in the original program and what the port does with it.

*Verified for the code; observed in the port.* A spray bottle sprays whenever
anyone lets go of it, not only the player. Each update, AlpoSprite's click
code (`4a7070`) copies the holder, and then any pending releaser, into the
bottle's last holder (`+3c48`). It then asks `GetDropped` (`420740`: no
holder now, but a last holder). When that is true, it calls the bottle's
RunClicksDropped (`4a3a80`), which restarts the mist at the bottle with the
last holder as the thrower. A pet lets go through the toy's `+220(0, pet)`,
which leaves the pet pending. It does this when it puts down what it carries
(DetachSprites), and when it uses the bottle (State 1's event 8 calls SetUsed
`4a88f0`). Every pet the mist then covers gets event 14 and the full spray
reaction: the punishment and goal 92 (`sprayed`). The goal's targets are the
bottle and the pet that let go, which can be the sprayed pet itself.

In the toy soak, the test male cat carried the Flea Spray Bottle. It then ran
`sprayed` with the bottle and the female cat, or itself, as the sprayer.
Both dogs and the room's host pet were sprayed the same way. See
[the toy soak](../../toys.md#toy-soak-pets-playing-with-the-built-toys) and
[spraying in Petting through the shared world](../../../pets/petting-and-cursor.md#petting-through-the-shared-world).
