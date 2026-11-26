# Hatching could retain the previous walking target

[Documentation](../../../README.md) | [Oddballz](../../README.md) | [Bugs](../../README.md#bugs)

Loading an egg reused the creature's movement target and waypoint from the previous visit. Native Cat setup seeds the waypoint at the stage centre (`10c0:20d1`, `10c0:20e9`) and clears both the Brain target and the independent walking target (`10c0:2173`, `10c0:217d`). The playpen now restores those values during setup. The hatch still opens at the egg's position.

The install-free regression drags a tray egg to the floor, leaves an old walking target and waypoint in the Cat, and releases the egg. It checks the reset at the first hatch state while the opening shell remains at the drop position. [Cat setup](../../../../web/oddballz/world.js) · [Authored floor hatch](../../../../tests/oddballz/oddballz-world-native-startup.test.mjs)

The prepared stock Walret replay also matched the reference pixels at all seven sampled stages, including emergence from the egg and resizing the room after hatch. [Walret reference replay](../../../../tests/oddballz/oddballz-creature.test.mjs)
