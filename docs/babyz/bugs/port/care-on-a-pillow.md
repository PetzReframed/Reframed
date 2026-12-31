# A baby on a pillow could miss a nap, a cry or a dirty diaper

Put an awake baby down on the [White or Blue Pillow](../../toys.md#the-white-and-blue-pillow) away from the edges of the room. A tired baby can yawn and settle there. A crying baby can start the crying motions, and a baby due to soil a diaper can do so and resume sitting. The port used to keep counting down the diaper timer during the sit but skipped the searches that could start those actions.

## When the sit can wait

The awake landing adds goal 18 at priority 99 (`0x5ca8a9`). Its constructor leaves byte `+0x19` clear. Its first execution selects plan 22 with `+0x15c` and `+0x15f` still clear (`0x5aa6ff`, `0x547814–0x547828`, `0x5aa281–0x5aa29f`, `0x547851–0x54786f`).

- Every 141 updates, [the biorhythm check](../../autonomous-play.md#poop-on-the-pages) can draw a cry, a due diaper or sleep (`0x55a585`, `0x55ab75–0x55ab91`). A baby already crying gets another search every 70 updates (`0x5572ea–0x557337`). The baby's rectangle must clear the left, right and bottom edges by at least 100 pixels.
- The cry and diaper have priority 99. [Sleep](../../sleep.md#sleeping-on-the-floor) shares that priority below energy 10 and waits at priority 75 from 10 through 29 (`0x5442ae`, `0x54bf0a`, `0x54d62e–0x54d667`).
- At equal priority 99 the new goal goes first and the sit waits with status 2 (`0x5ab83f–0x5ab860`, `0x5ab921`). The cry clears the waiting goals (`0x5443b4`). After soiling a diaper the baby can resume watching the pillow's center. A baby put down asleep gets goal 32 directly (`0x5ca763`).

[Entry playback](../../../../web/babyz/entry-playback.mjs) uses the same care searches during the sit and on the floor. [Generated room tests](../../../../tests/babyz/idle-goal.test.mjs) cover the energy boundary, both crying checks, moving the pillow after soiling and the room edge. [Installed comparisons](../../../../tests/babyz/test_installed_goal_manager.py) check the search and priority instructions. The timing of these actions has not been compared with a running copy of the original game.
