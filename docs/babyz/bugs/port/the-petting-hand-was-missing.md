# The petting hand was missing

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A baby could giggle while the pointer stayed still and the stroke made no sound. In the house, press beside a baby and drag across it to see the hand turn and stroke the baby. Each stroke plays one of four sounds. Releasing the button gives the pointer back.

The [house builder](../../../../tools/babyz/assets/build.py) kept only the four frames for helping a baby stand. It now carries the original [petting cursors](../../../../tools/babyz/program.py) too. The [house page](../../../../tools/babyz/house_browser.py) reads each hotspot and the sounds from the cursor list. [Tickling](../../autonomous-play.md#tickling) waits for each stroke to finish before it can start another. Cleaning toys keep their own controls.

[Floor tests](../../../../tests/babyz/tickling.test.mjs) check the four choices, a silent gesture, cancellation and toy use. [Couch tests](../../../../tests/babyz/nursery-crib.test.mjs) check two consecutive strokes. The [installation comparison](../../../../tests/babyz/test_installed_tickling.py) reads the instructions, animation rows, cursor groups and recordings. It does not compare the timing of a running original game.
