# Toys could jump across the room when the chest changed

Put six flat toys in the Hippo, open it and choose the red Chest. Only four fit. The two left over used to reappear at random horizontal positions halfway up the room, far from where their pictures had been.

[The chest](../../../../web/babyz/chest.mjs) keeps each picture's centre relative to the chest. When an open chest shrinks, it adds the old chest's last position to that centre for each toy left out. [The toy](../../../../web/babyz/intercom.mjs) centres its full-size resting frame there, brings any overhanging edge inside the room and saves the new position before starting its fall.

This applies to the ordinary two-dimensional toys that use `ToySprite::RemInHostExtraCode` and have an `AwayA` picture. The placement of toys hidden by a closed lid, 3D toys and toys with their own return rules remains unverified. Those paths keep their previous behaviour. A [refused saved slot](rejected-chest-slot.md) has no visible picture to fall from and keeps its saved room position.

## Checks

[The chest tests](../../../../tests/babyz/chest.test.mjs) move the Hippo after loading short and tall pictures and compare open and closed transfers. [The room tests](../../../../tests/babyz/room-toys.test.mjs) check the Rubber Star Ball in a different room, both room corners, a reload before the first fall update and a missing picture.

[The installation comparison](../../../../tests/babyz/test_installed_chest.py) checks the transfer, filmstrip reset and centre arithmetic in the original executable. See [the travelling toy chest](../../rooms.md#the-travelling-toy-chest) for the instructions and the limits of the comparison.
