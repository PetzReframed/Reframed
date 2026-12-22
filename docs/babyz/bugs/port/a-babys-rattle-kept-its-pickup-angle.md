# A baby’s Rattle kept its pickup angle

The [Rattle](../../toys.md#the-rattle) followed a baby’s hand but kept the angle it had when picked up. A player could make it swing sideways, but lifting and lowering it produced no swing in depth.

The [baby’s update](../../../../web/babyz/entry-playback.mjs) takes three angles from the wrist pose and keeps the grip at the attachment point. The [toy controller](../../../../web/babyz/intercom.mjs) also uses the original vertical swing when the player holds the Rattle. Both use the [live model](../../../../web/babyz/live-models.mjs). On release, the loose Rattle keeps the last roll. Its loose frames still have no other rotation.

The [hand checks](../../../../tests/babyz/rattle.test.mjs) exercise both holders. The original comparisons check [the wrist mapping](../../../../tests/babyz/test_installed_event_search.py), [the swing divisor](../../../../tests/babyz/test_installed_toys.py) and [the pixels and grip](../../../../tests/babyz/test_installed_doll_drawing.py) in the resting and upright poses. These checks do not compare a moving hand against a recording of the original game.
