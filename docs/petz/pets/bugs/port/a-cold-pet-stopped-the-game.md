# A cold pet stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

Every cold pet's ActCold stopped the game, because the port sent its trait mapping down the same unrouted chains as the Back Yard bark filter. A static sweep after the Back Yard stop found it; this page gives the cause, the fix and its test.

- GoalActCold's Execute (Snow Scene.env `100044e0`) maps trait 14 through Pet
  `+410` (14, 1, 50) twice before it subtracts energy (biorhythm 0) and adds
  sickness (biorhythm 3). It went down
  the same unrouted gift and chase chains, so every cold pet's ActCold stopped
  the game. `native-snow-scene-act-cold.js` maps it like the Back Yard filter.
  (Found by a static sweep of the goal modules that use the gift filter's chain,
  after the Back Yard stop.)

## Tests

- `tests/petz/native-snow-scene-act-cold.test.mjs`: "cold execution maps trait 14
  through the pet itself when no candidate hook is installed".
