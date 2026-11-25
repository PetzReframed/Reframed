# Long stroking stopped the game

[Documentation](../../../../README.md) | [Pets](../../README.md) | [Bugs](../../README.md#bugs)

Long stroking used to stop the game in CanGoToSleepAfterPetting (`4d6330`), which the port has since implemented from the original. A static sweep and the scene soak found it; this page gives what the routine does.

- CanGoToSleepAfterPetting (`4d6330`, `native-pet-sleep-after-petting.js`):
  sets `+4a74`, calls GoalManager `+34(-1, 0)`, adds goal 86 at 98 with empty
  targets and 1, 1, 0, then runs CleanUpAfterPetting (`4d6040`). Long stroking
  used to stop the game here.
