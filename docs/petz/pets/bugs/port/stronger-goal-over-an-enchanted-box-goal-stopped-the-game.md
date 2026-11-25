# A stronger goal over an Enchanted Box goal stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

A higher-priority goal arriving while an Enchanted Box goal ran stopped the game in the Back Yard, because the box's goal descriptors did not expose the bytes AddGoal reads. It was reported from play; this page gives the fix.

- Enchanted Box goal descriptors expose their bytes `+14..+1b` on the
  registry readback (`native-enchanted-box-behavior-registration.js`), so a
  running Enchanted Box goal can be pushed out by a higher-priority goal
  (AddGoal `51b7c0` reads `+16`). Before the fix this stopped the game
  (Back Yard).
