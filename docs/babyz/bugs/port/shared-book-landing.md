# Babies landed on top of each other at a picture book

Place a baby by an open picture book, then release another baby above the same book. The house used to send both babies to the point 30 pixels below the bottom of the book, even when the first baby's drawing covered it.

The [landing code](../../../../web/babyz/entry-playback.mjs) now checks that point against the other babies' draw rectangles in the room. It tries a spot to the left, then to the right, then farther down. The original game tests only the landing point and accepts the final draw unconditionally, so the babies can still overlap. Moving a playmate after the release leaves the chosen destination in place.

The [generated tests](../../../../tests/babyz/idle-goal.test.mjs) cover the edges of a drawing, a second playmate blocking the left side, both sides blocked and a baby away from the room. The [instruction comparison](../../../../tests/babyz/test_installed_event_search.py) follows the room list, offsets and saved point in `BabyStateDroppedAtBook::Execute` (`0x5bbe77–0x5bc2a2`, `0x5bc466–0x5bc46c`). See [pickup and release](../../poses-and-saves.md) for the rest of the landing.
