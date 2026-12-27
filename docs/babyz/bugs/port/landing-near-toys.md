# A baby could miss a soft landing or a nearby bottle

Release a baby low over a Sponge or Towel. The baby used to land on the floor because the house checked only for the two pillows. [Entry playback](../../../../web/babyz/entry-playback.mjs) now uses the original size and softness tests. The original search (`0x5da2cf–0x5da39d`) asks for both size 100 and softness 75 with operator 1. That operator uses an inclusive lower bound (`0x5ede02`, `0x5edcee`). A small soft Rag still falls short.

For an ordinary landing, the baby used to look past loose feeding tools, jars and records. The search now includes those layers in room order. It takes the nearest toy in front within 150 pixels, keeping the first on a tie. The body turns toward the position at release. A separate choice lets the eyes and head follow a moving toy.

A drum or bucket on another baby's tray could also intercept a drop meant for a toy on the floor. The room search skips trays. It visits matching instruments, towers, buckets, bowls and soft toys in drawing order, even when a newer copy was created later in the page. Books still compete by distance, with drawing order settling a tie. A blocked first tower still ends the tower search.

## Checks

- [Overlapping toys](../../../../tests/babyz/idle-goal.test.mjs) and [towers](../../../../tests/babyz/blocks.test.mjs) check changes in drawing order. The [installed search](../../../../tests/babyz/test_installed_event_search.py) checks the host flags for the drop.
- [Generated landings](../../../../tests/babyz/nursery-crib.test.mjs) test both limits, the press at contact and the sit.
- [Gaze and turning](../../../../tests/babyz/idle-goal.test.mjs) cover moving a bottle, Spoon, food jar or disc and keeping a stored or tray item out of the search.
- The original comparisons read the [operators](../../../../tests/babyz/test_installed_pillows.py), [stock softness](../../../../tests/babyz/test_installed_crib.py) and [landing search](../../../../tests/babyz/test_installed_crawl.py). They do not replay a full room.
