# A baby missed a chance to answer a first gift

[Documentation](../../../README.md) | [Babyz](../../README.md) | [Bugs](../../README.md#bugs)

A baby with a partial word list could learn a toy's name when a playmate
[offered it](../../autonomous-play.md#bringing-a-toy-to-a-playmate), yet go
straight to playing with it. The game checked for a pronunciation before
the baby could learn one.

[Entry playback](../../../../web/babyz/entry-playback.mjs) now lets the baby
accept the talking goal first. That can fill in the missing pronunciations
before the baby chooses a word. The usual speech rules still govern what
the player hears.

The [original instruction checks](../../../../tests/babyz/test_installed_glance.py)
cover the concept check and the order of the two goals. The
[playmate tests](../../../../tests/babyz/idle-goal.test.mjs) follow a first
gift through learning, answering and playing. A baby busy entering the room
ignores the offer and keeps its previous word list.
