# A baby could miss a soft landing or a nearby bottle

Release a baby low over a Sponge or Towel. The baby used to land on the floor because the house checked only for the two pillows. [Entry playback](../../../../web/babyz/entry-playback.mjs) now uses the original size and softness tests. The original search (`0x5da2cf–0x5da39d`) asks for both size 100 and softness 75 with operator 1. That operator uses an inclusive lower bound (`0x5ede02`, `0x5edcee`). A small soft Rag still falls short.

For an ordinary landing, the baby used to look past loose feeding tools, jars and records. The search now includes those layers in room order. It takes the nearest toy in front within 150 pixels, keeping the first on a tie. The body turns toward the position at release. A separate choice lets the eyes and head follow a moving toy.

## Checks

- [Generated landings](../../../../tests/babyz/nursery-crib.test.mjs) test both limits, the press at contact and the sit.
- [Gaze and turning](../../../../tests/babyz/idle-goal.test.mjs) cover moving a bottle, Spoon, food jar or disc and keeping a stored or tray item out of the search.
- The original comparisons read the [operators](../../../../tests/babyz/test_installed_pillows.py), [stock softness](../../../../tests/babyz/test_installed_crib.py) and [landing search](../../../../tests/babyz/test_installed_crawl.py). They do not replay a full room.
