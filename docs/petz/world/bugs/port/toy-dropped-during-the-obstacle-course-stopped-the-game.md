# A toy dropped while the obstacle course runs stopped the game

[Documentation](../../../../README.md) | [World](../../README.md) | [Bugs](../../README.md#bugs)

A toy dropped in the AsianTemple while the obstacle course ran stopped the game, because the course's own dispatch answered neither of the two drop questions its table keeps from AlpoSprite. The long-play soak found it; this page gives the cause, the fix and its test.

- MG_ObstacleCourse's table (`5c7d20`) keeps AlpoSprite's GetDropTest
  (`4a7890`, `+1a4`) and GetIsInside (`4a7bb0`, `+1bc`). A toy dropped in the
  AsianTemple while the obstacle course runs asks every scene sprite both; the
  course's own dispatch answered neither (its children did), so the drop
  stopped the game. `native-mini-game-obstacle-course.js` routes them to
  `native-alpo-drop-targets.js`, as the children do.

## Tests

- `tests/petz/native-mini-game-obstacle-course-original.test.mjs`: "the running course
  answers a dropped toy's +1bc and +1a4 with the AlpoSprite bodies".
