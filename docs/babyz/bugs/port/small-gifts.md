# Babies overlooked loose treats and cabinet toys repeated a size

The Cracker Box and Cookie Jar gave the hand a snack without a size.
Babies skipped it when choosing a gift or gathering toys. Some shelf
copies also inherited a size from the toy already in the room. Every
copy of the Rubber Ducky qualified for the first gift search.

`FindSmallDesktopToy` looks for size 40 or less, then 80 or less
(`0x596f45`, `0x5970dd`). The call through `0x59494f` uses the ordinary
toy list. A loose snack can be a gift even though type 55 stays out of
the favorites list.

The [room](../../../../web/babyz/intercom.mjs) now gives a loose snack a
size from 5 to 10. The Ducky and Duo Ball draw 35 to 45, the Star Ball,
Rattle and Blue Brush 40 to 50, and the Rag 10 to 20. A saved copy
keeps its size. Older copies without a recorded size retain the size of
their room model when it has one.

The [dispenser tests](../../../../tests/babyz/room-toys.test.mjs)
cover both snacks, the cabinet ranges and reloading a copy.
The [playmate tests](../../../../tests/babyz/idle-goal.test.mjs)
check a delivery to another baby. The [installed gift comparison](../../../../tests/babyz/test_installed_glance.py)
checks the two limits and the choice among matches.
