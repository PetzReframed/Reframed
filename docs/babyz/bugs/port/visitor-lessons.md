# A baby could hear a visitor's name but could not learn it

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A butterfly or bunny could catch a baby's eye, but a word lesson searched
only the toys drawn by the hand and the room's movable toy layer.

The original dictionary associates butterfly with concept 101 and bunny
and rabbit with 102. After checking the held object the original looks for
a match in the room (`0x59a4bc`). It asks for toys of kind 6 and compares
their word numbers, keeping the closest draw point
(`0x594bcc–0x594e31`, `0x5d70e7–0x5d7181`). See the
[bunny](../../../../tests/babyz/test_installed_bunny.py),
[butterfly](../../../../tests/babyz/test_installed_event_search.py)
and [teaching](../../../../tests/babyz/test_installed_goal_manager.py) checks.

The [lesson](../../../../web/babyz/entry-playback.mjs) asks the room for
its visible visitors. It follows the same visitor through a move and ends
if the visitor disappears. Both animals stay out of the baby's hands.

After a lesson the original searches for the word again at `0x54f108`.
A match adds goal 23 at priority 98 and starts the [wait before repeating
a word](repeating-a-word-after-a-toy-lesson.md). The butterfly can lead to
[ordinary play](ordinary-butterfly-play.md). The bunny fails the strong
container check (`0x54aeaa–0x54aeee`). Both visitors can still start a
chase through event 21, the same event as [looking around](looking-around-the-room.md).

[Generated lessons](../../../../tests/babyz/idle-goal.test.mjs) check
selection, a crawl toward the moving animal, departure, praise and the search after a lesson.
The [bunny](../../../../tests/babyz/bunny.test.mjs) and
[butterfly](../../../../tests/babyz/butterflies.test.mjs) checks cover
the actual room queries. Exact timing in the running original is unverified.
